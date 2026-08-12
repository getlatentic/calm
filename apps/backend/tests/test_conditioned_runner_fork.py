"""Runner-level test: C4 forks C3's pack instead of regenerating.

Proves the H1 generation pass calls the generator once per owning condition (C0-C3)
and that the teacher-validation condition (C4) reuses C3's *exact* generation result —
so the C3->C4 contrast isolates the teacher gate, with no wasted 5th generation.
The artefact-materialisation internals are faked (this is about the fork wiring).
"""

from __future__ import annotations

import uuid
from collections.abc import Sequence
from types import TracebackType

import pytest

from app.domains.experiments.domain.types import ConditionCode
from app.domains.experiments.study_pack.condition_runs.records import (
    CompletedConditionRun,
    FailedConditionRun,
)
from app.domains.experiments.study_pack.conditions.profiles import ConditionProfile
from app.domains.experiments.study_pack.conditions.study_design import PILOT_ONE_LESSON_CONFIG
from app.domains.experiments.study_pack.request.h1.builder import H1StudyPackRequestBuilder
from app.domains.experiments.study_pack.request.sources import LessonSources
from app.domains.experiments.study_pack.workflow.generated_pack import GeneratedStudyPack
from app.domains.experiments.study_pack.workflow.h1.execution import (
    H1ExecutionContext,
    H1ExperimentInput,
)
from app.domains.experiments.study_pack.workflow.h1.experiment import H1Experiment
from app.domains.experiments.study_pack.workflow.h1.outcomes import H1Complete, H1Partial
from app.shared.session_plan_view import SessionPlanView


class _FakeService:
    """Records which conditions actually generate and returns a unique result each time."""

    def __init__(self) -> None:
        self.generated: list[ConditionCode] = []

    async def generate(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        profile: ConditionProfile,
        sources: LessonSources,
    ) -> GeneratedStudyPack:
        code = profile.condition_code
        self.generated.append(code)
        return GeneratedStudyPack(
            request=H1StudyPackRequestBuilder().build(
                experiment_id=experiment_id,
                lesson_id=lesson_id,
                session_plan=session_plan,
                profile=profile,
                sources=sources,
            ),
            sections=[],
        )


class _RecordingStore:
    def __init__(self) -> None:
        self.successes: list[CompletedConditionRun] = []
        self.failures: list[tuple[ConditionCode, str]] = []

    async def save_completed(
        self,
        *,
        records: Sequence[CompletedConditionRun],
    ) -> None:
        self.successes.extend(records)

    def add_failed(
        self,
        *,
        record: FailedConditionRun,
    ) -> None:
        self.failures.append((record.condition_code, record.error))


class _RecordingUnitOfWork:
    def __init__(self, store: _RecordingStore) -> None:
        self._store = store
        self.entries = 0
        self.commits = 0

    def __call__(self) -> _RecordingUnitOfWork:
        return self

    async def __aenter__(self) -> _RecordingUnitOfWork:
        self.entries += 1
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc_value: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        return None

    async def commit(self) -> None:
        self.commits += 1

    async def add_completed(self, *, runs: Sequence[CompletedConditionRun]) -> None:
        await self._store.save_completed(records=runs)

    def add_failed(self, *, run: FailedConditionRun) -> None:
        self._store.add_failed(record=run)


@pytest.mark.asyncio
async def test_run_h1_generates_c0_c3_once_and_forks_c4_from_c3() -> None:
    service = _FakeService()
    store = _RecordingStore()
    unit_of_work = _RecordingUnitOfWork(store)
    experiment = H1Experiment(
        condition_packs=service,
        open_transaction=unit_of_work,
    )

    outcome = await experiment.run(
        experiment_input=H1ExperimentInput(
            execution=H1ExecutionContext(
                execution_db_id=uuid.uuid4(),
                execution_id="EXE-1",
                experiment_id="EXP-1",
                lesson_id="LPV-1",
                plan_version_id="LPV-1",
                session_plan=SessionPlanView.model_validate({"subject": "Mathematics"}),
                sources=LessonSources(),
                study_config=PILOT_ONE_LESSON_CONFIG,
            )
        ),
    )

    # Only C0-C3 generate (4 calls, not 5); C4 owns no generation.
    assert service.generated == [
        ConditionCode.C0,
        ConditionCode.C1,
        ConditionCode.C2,
        ConditionCode.C3,
    ]
    # All five conditions still persist a run, in registry order.
    assert [write.condition_code for write in store.successes] == [
        ConditionCode.C0,
        ConditionCode.C1,
        ConditionCode.C2,
        ConditionCode.C3,
        ConditionCode.C4,
    ]
    # The fork: C4's pack IS C3's exact generation result (same object), not a new draw.
    by_code = {write.condition_code: write.result for write in store.successes}
    assert by_code[ConditionCode.C4] is by_code[ConditionCode.C3]
    assert len(store.successes) == 5
    assert isinstance(outcome, H1Complete)
    assert unit_of_work.entries == 1
    assert unit_of_work.commits == 1


@pytest.mark.asyncio
async def test_run_h1_persists_and_returns_partial_when_one_condition_fails() -> None:
    """One condition failing must NOT abort the batch: the others persist + a
    FAILED run is recorded and returned as an expected application outcome."""

    class _FailC2Service:
        def __init__(self) -> None:
            self.generated: list[ConditionCode] = []

        async def generate(
            self,
            *,
            experiment_id: str,
            lesson_id: str,
            session_plan: SessionPlanView,
            profile: ConditionProfile,
            sources: LessonSources,
        ) -> GeneratedStudyPack:
            code = profile.condition_code
            self.generated.append(code)
            if code == ConditionCode.C2:
                raise RuntimeError("LLM timeout")
            return GeneratedStudyPack(
                request=H1StudyPackRequestBuilder().build(
                    experiment_id=experiment_id,
                    lesson_id=lesson_id,
                    session_plan=session_plan,
                    profile=profile,
                    sources=sources,
                ),
                sections=[],
            )

    service = _FailC2Service()
    store = _RecordingStore()
    unit_of_work = _RecordingUnitOfWork(store)
    experiment = H1Experiment(
        condition_packs=service,
        open_transaction=unit_of_work,
    )

    outcome = await experiment.run(
        experiment_input=H1ExperimentInput(
            execution=H1ExecutionContext(
                execution_db_id=uuid.uuid4(),
                execution_id="EXE-1",
                experiment_id="EXP-1",
                lesson_id="LPV-1",
                plan_version_id="LPV-1",
                session_plan=SessionPlanView.model_validate({"subject": "Mathematics"}),
                sources=LessonSources(),
                study_config=PILOT_ONE_LESSON_CONFIG,
            )
        ),
    )

    # Only C2 failed; the others persist as success (incl. C4, which forks C3).
    assert isinstance(outcome, H1Partial)
    assert [failure.condition_code for failure in outcome.failed_conditions] == [ConditionCode.C2]
    persisted_ok = [write.condition_code for write in store.successes]
    assert ConditionCode.C2 not in persisted_ok
    assert set(persisted_ok) == {
        ConditionCode.C0,
        ConditionCode.C1,
        ConditionCode.C3,
        ConditionCode.C4,
    }
    assert [code for code, _ in store.failures] == [ConditionCode.C2]
    assert unit_of_work.entries == 1
    assert unit_of_work.commits == 1
