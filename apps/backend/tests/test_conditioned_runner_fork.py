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

from app.domains.experiments.domain.types import ConditionCode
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
        self, *, experiment_id: str, lesson_id: str, session_plan: object, profile: object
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

    async def _fake_persist(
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
