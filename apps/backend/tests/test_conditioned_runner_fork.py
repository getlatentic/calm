"""Runner-level test: C4 forks C3's pack instead of regenerating.

Proves the H1 generation pass calls the generator once per owning condition (C0-C3)
and that the teacher-validation condition (C4) reuses C3's *exact* generation result —
so the C3->C4 contrast isolates the teacher gate, with no wasted 5th generation.
The artefact-materialisation internals are faked (this is about the fork wiring).
"""

from __future__ import annotations

import uuid
from contextlib import asynccontextmanager
from types import SimpleNamespace
from typing import Any, cast

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.domain.types import ConditionCode, PartialConditionFailureError
from app.domains.experiments.study_pack.runner import (
    ConditionedExperimentRunner,
    _RunPersistencePayload,
)
from app.domains.experiments.study_pack.study_design import PILOT_ONE_LESSON_CONFIG
from app.shared.session_plan_view import SessionPlanView


class _FakeService:
    """Records which conditions actually generate and returns a unique result each time."""

    def __init__(self) -> None:
        self.generated: list[ConditionCode] = []

    async def generate_base(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: object,
        profile: object,
        source_excerpts: dict[str, str] | None = None,
        objective_record_links: dict[str, dict[str, tuple[int, int]]] | None = None,
    ) -> SimpleNamespace:
        code = cast(Any, profile).condition_code
        self.generated.append(code)
        return SimpleNamespace(condition=code.value)  # identity-distinct per generation


class _FakeDB:
    def add(self, obj: object) -> None:  # not exercised — _persist_run is faked
        raise AssertionError("_persist_run should be faked; db.add must not run")

    async def commit(self) -> None:
        return None

    def begin_nested(self) -> Any:  # noqa: ANN401  # async context manager stand-in
        """No-op SAVEPOINT for the atomic-persistence wrap.

        Real ``AsyncSession.begin_nested`` returns an async context manager
        that opens a SAVEPOINT. Here ``_persist_run`` is monkeypatched out
        and ``db.add`` is asserted-against, so the wrap has no DB work to
        do — but it still must compose as ``async with``.
        """

        @asynccontextmanager
        async def _noop() -> Any:  # noqa: ANN401
            yield None

        return _noop()


@pytest.mark.asyncio
async def test_run_h1_generates_c0_c3_once_and_forks_c4_from_c3(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    service = _FakeService()
    runner = ConditionedExperimentRunner(service=cast(Any, service))

    persisted: list[tuple[ConditionCode, object]] = []

    def _fake_persist(
        *,
        db: object,
        payload: _RunPersistencePayload,
    ) -> SimpleNamespace:
        persisted.append((payload.condition_code, payload.result))
        return SimpleNamespace(
            experiment_condition_run_id=f"run:{payload.condition_code.value}",
            condition_code=payload.condition_code.value,
        )

    monkeypatch.setattr(runner, "_persist_run", _fake_persist)

    runs = await runner.run_h1(
        db=cast(AsyncSession, _FakeDB()),
        execution_db_id=uuid.uuid4(),
        execution_id="EXE-1",
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        plan_version_id="LPV-1",
        session_plan=SessionPlanView.model_validate({"subject": "Mathematics"}),
        study_config=PILOT_ONE_LESSON_CONFIG,
    )

    # Only C0-C3 generate (4 calls, not 5); C4 owns no generation.
    assert service.generated == [
        ConditionCode.C0,
        ConditionCode.C1,
        ConditionCode.C2,
        ConditionCode.C3,
    ]
    # All five conditions still persist a run, in registry order.
    assert [code for code, _ in persisted] == [
        ConditionCode.C0,
        ConditionCode.C1,
        ConditionCode.C2,
        ConditionCode.C3,
        ConditionCode.C4,
    ]
    # The fork: C4's pack IS C3's exact generation result (same object), not a new draw.
    by_code = dict(persisted)
    assert by_code[ConditionCode.C4] is by_code[ConditionCode.C3]
    assert len(runs) == 5


@pytest.mark.asyncio
async def test_run_h1_persists_partial_and_raises_when_one_condition_fails(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """One condition failing must NOT abort the batch: the others persist + a
    FAILED run is recorded for the failed one, then ``PartialConditionFailureError``
    is raised so the execution is marked failed-but-partial."""

    class _FailC2Service:
        def __init__(self) -> None:
            self.generated: list[ConditionCode] = []

        async def generate_base(
            self,
            *,
            experiment_id: str,
            lesson_id: str,
            session_plan: object,
            profile: object,
            source_excerpts: dict[str, str] | None = None,
            objective_record_links: dict[str, dict[str, tuple[int, int]]] | None = None,
        ) -> SimpleNamespace:
            code = cast(Any, profile).condition_code
            self.generated.append(code)
            if code == ConditionCode.C2:
                raise RuntimeError("LLM timeout")
            return SimpleNamespace(condition=code.value)

    service = _FailC2Service()
    runner = ConditionedExperimentRunner(service=cast(Any, service))

    persisted_ok: list[ConditionCode] = []
    persisted_failed: list[tuple[ConditionCode, str]] = []

    def _fake_persist(*, db: object, payload: _RunPersistencePayload) -> SimpleNamespace:
        persisted_ok.append(payload.condition_code)
        return SimpleNamespace(condition_code=payload.condition_code.value)

    def _fake_failed(
        *,
        db: object,
        execution_db_id: object,
        hypothesis: object,
        condition_code: ConditionCode,
        profile: object,
        error: str,
        student_id: object = None,
        focal_case_db_id: object = None,
    ) -> SimpleNamespace:
        persisted_failed.append((condition_code, error))
        return SimpleNamespace(condition_code=condition_code.value)

    monkeypatch.setattr(runner, "_persist_run", _fake_persist)
    monkeypatch.setattr(runner, "_persist_failed_run", _fake_failed)

    with pytest.raises(PartialConditionFailureError) as exc:
        await runner.run_h1(
            db=cast(AsyncSession, _FakeDB()),
            execution_db_id=uuid.uuid4(),
            execution_id="EXE-1",
            experiment_id="EXP-1",
            lesson_id="LPV-1",
            plan_version_id="LPV-1",
            session_plan=SessionPlanView.model_validate({"subject": "Mathematics"}),
            study_config=PILOT_ONE_LESSON_CONFIG,
        )

    # Only C2 failed; the others persist as success (incl. C4, which forks C3).
    assert exc.value.failed_codes == [ConditionCode.C2.value]
    assert ConditionCode.C2 not in persisted_ok
    assert set(persisted_ok) == {
        ConditionCode.C0,
        ConditionCode.C1,
        ConditionCode.C3,
        ConditionCode.C4,
    }
    assert [code for code, _ in persisted_failed] == [ConditionCode.C2]
