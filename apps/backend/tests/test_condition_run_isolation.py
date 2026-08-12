"""Cross-run contamination between condition runs of one execution.

The sibling suite ``test_condition_leakage_downstream`` asks whether a single
condition's pack can contain material that condition forbids. This one asks the
other half: can one condition run reach into another's record?

Three places share mutable state by design:

* the H2 learner executor reads ONE ``H2ExecutionContext.base_sections`` list for
  every H2 condition AND every focal learner, and persists only after all of them
  have generated.
* the H1 condition-family executor hands C4 the very same
  ``GeneratedStudyPack`` object as C3
  (the fork is deliberate — the teacher gate must be applied to C3's actual pack),
  so two condition writes project one object.
* failed-condition regeneration deletes and re-persists a condition plus everything
  that forks it.

Each test drives the real experiment workflow (persistence faked, no DB) and asserts that
nothing one run does is observable in another's persisted projection.
"""

from __future__ import annotations

import random
import uuid
from collections.abc import Sequence
from datetime import datetime, timezone
from types import SimpleNamespace, TracebackType
from typing import Any, cast

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.experiments.application.condition_retry import regenerate_failed_condition
from app.domains.experiments.domain.types import ConditionCode, ConditionRunStatus, Hypothesis
from app.domains.experiments.infrastructure.models import ExperimentConditionRun
from app.domains.experiments.study_pack.condition_runs.records import (
    CompletedConditionRun,
    FailedConditionRun,
)
from app.domains.experiments.study_pack.conditions.profiles import profile_for
from app.domains.experiments.study_pack.conditions.study_design import PILOT_ONE_LESSON_CONFIG
from app.domains.experiments.study_pack.infrastructure.generated_pack_record import (
    generated_pack_record,
)
from app.domains.experiments.study_pack.infrastructure.review_pack_artefact import (
    review_pack_manifest,
)
from app.domains.experiments.study_pack.request.schemas import (
    H2StudyPackRequest,
    ObjectiveLearnerState,
    SectionGenerationUnit,
    SourceFigure,
    StudyPackRequest,
)
from app.domains.experiments.study_pack.section.assembly import normalise_section
from app.domains.experiments.study_pack.section.schemas import (
    StudyPackBlock,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.workflow.deps import (
    StudyPackOperations,
)
from app.domains.experiments.study_pack.workflow.h1.execution import (
    H1ExecutionContext,
    H1ExperimentInput,
)
from app.domains.experiments.study_pack.workflow.h1.experiment import H1Experiment
from app.domains.experiments.study_pack.workflow.h2.execution import (
    H2ExecutionContext,
    H2ExperimentInput,
    H2LearnerContext,
)
from app.domains.experiments.study_pack.workflow.h2.experiment import H2Experiment
from app.domains.experiments.study_pack.workflow.h2.learner_conditions import (
    GenerateLearnerConditions,
)
from app.domains.experiments.study_pack.workflow.h2.outcomes import H2LearnerResult
from tests.condition_leakage_support import (
    CanaryPlan,
    EchoModel,
    build_canary_plan,
    conditioned_generation,
    fuzz_seeds,
)

_CREATED_AT = datetime(2026, 8, 10, tzinfo=timezone.utc)
_MUTATION_MARK = "SCRIBBLED-BY-P1"


class _FakeDB:
    """Session stand-in used when persistence is replaced by a recording store."""

    def __init__(self) -> None:
        self.commits = 0

    async def commit(self) -> None:
        self.commits += 1


def _generation(model: EchoModel) -> StudyPackOperations:
    return conditioned_generation(model)


class _RecordingStore:
    def __init__(self, target: ExperimentConditionRun | None = None) -> None:
        self.target = target
        self.captured: list[tuple[ConditionCode, Any]] = []
        self.writes: list[CompletedConditionRun] = []
        self.batch_sizes: list[int] = []
        self.replaced_codes: list[ConditionCode] = []

    async def save_completed(
        self,
        *,
        records: Sequence[CompletedConditionRun],
        **_kwargs: object,
    ) -> list[SimpleNamespace]:
        self.batch_sizes.append(len(records))
        self._capture(records)
        return [SimpleNamespace(condition_code=record.condition_code.value) for record in records]

    def add_failed(self, **_kwargs: object) -> SimpleNamespace:
        raise AssertionError("this test expects every condition to succeed")

    async def find(
        self,
        *,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
        condition_code: ConditionCode,
    ) -> ExperimentConditionRun | None:
        return self.target

    async def has_failures(
        self,
        *,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
    ) -> bool:
        return False

    async def replace_family(
        self,
        *,
        db: AsyncSession,
        execution_db_id: uuid.UUID,
        condition_codes: Sequence[ConditionCode],
        records: Sequence[CompletedConditionRun],
    ) -> None:
        self.replaced_codes = condition_codes
        self._capture(records)

    def _capture(self, writes: Sequence[CompletedConditionRun]) -> None:
        self.writes.extend(writes)
        self.captured.extend((write.condition_code, write.result) for write in writes)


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


def _manifest(result: Any, artefact_id: str, *, student_id: str | None = None) -> dict:
    return review_pack_manifest(
        result,
        artefact_id=artefact_id,
        plan_version_id="LPV-1",
        scope=ArtefactScope.CLASS_LEVEL if student_id is None else ArtefactScope.LEARNER_LEVEL,
        student_id=student_id,
        created_at=_CREATED_AT,
    )


# ===== H2: one base pack, many condition runs and learners =====


class _ScribblingPersonaliser(EchoModel):
    """Personaliser that writes on the base section it was handed.

    Nothing in production mutates a base section today, so this stands in for any
    future in-place normalisation — and for the real hazard the learner executor
    could expose: P0's record and every later learner read the same objects.
    """

    async def personalise_section(
        self,
        *,
        request: StudyPackRequest,
        unit: SectionGenerationUnit,
        base_section: StudyPackSectionOutput,
        learner_state: ObjectiveLearnerState,
    ) -> StudyPackSectionOutput:
        learner_id = cast(H2StudyPackRequest, request).focal_learner_id
        base_section.title = f"{_MUTATION_MARK} {learner_id}"
        base_section.blocks.append(
            StudyPackBlock(
                block_id=f"{_MUTATION_MARK}-{learner_id}",
                block_type="explanation",
                text=f"{_MUTATION_MARK} {learner_id}",
                lesson_objective_id=base_section.lesson_objective_id,
            )
        )
        return await super().personalise_section(
            request=request,
            unit=unit,
            base_section=base_section,
            learner_state=learner_state,
        )


async def _base_sections(plan: CanaryPlan) -> list[StudyPackSectionOutput]:
    """An approved C4-style base pack for the H2 runs to share."""
    result = await _generation(EchoModel()).condition_packs.generate(
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        session_plan=plan.view,
        profile=profile_for(Hypothesis.H1, ConditionCode.C3),
        sources=plan.sources,
    )
    return result.sections


def _learner_ctx(plan_sections: list[StudyPackSectionOutput], learner: str) -> H2LearnerContext:
    return H2LearnerContext(
        focal_learner_id=learner,
        focal_case_db_id=uuid.uuid4(),
        learner_states={
            section.lesson_objective_id: ObjectiveLearnerState(
                lesson_objective_id=section.lesson_objective_id, mastery_band="remediate"
            )
            for section in plan_sections
        },
    )


@pytest.mark.asyncio
@pytest.mark.parametrize("seed", fuzz_seeds(11, 47))
async def test_h2_runs_never_share_base_section_objects(
    seed: int,
) -> None:
    plan = build_canary_plan(random.Random(seed))
    base_sections = await _base_sections(plan)
    pristine = [section.model_dump(mode="json") for section in base_sections]
    execution_ctx = H2ExecutionContext(
        execution_db_id=uuid.uuid4(),
        execution_id="EXE-1",
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        plan_version_id="LPV-1",
        session_plan=plan.view,
        base_sections=base_sections,
        base_pack_id="AT-C4",
        study_config=PILOT_ONE_LESSON_CONFIG,
        sources=plan.sources,
    )

    store = _RecordingStore()
    unit_of_work = _RecordingUnitOfWork(store)
    experiment = H2Experiment(
        learners=GenerateLearnerConditions(_generation(_ScribblingPersonaliser()).learner_packs),
        open_transaction=unit_of_work,
    )
    await experiment.run(
        experiment_input=H2ExperimentInput(
            execution=execution_ctx,
            learners=tuple(_learner_ctx(base_sections, learner) for learner in ("STU-A", "STU-B")),
        ),
    )
    payloads_by_learner = {
        learner: {
            write.condition_code: write.result
            for write in store.writes
            if write.student_id == learner
        }
        for learner in ("STU-A", "STU-B")
    }
    assert store.batch_sizes == [4]
    assert unit_of_work.entries == 1
    assert unit_of_work.commits == 1

    # The execution's approved base pack is untouched by any learner's run.
    assert [section.model_dump(mode="json") for section in base_sections] == pristine

    for learner, by_code in payloads_by_learner.items():
        assert isinstance(by_code[ConditionCode.P0].request, H2StudyPackRequest)
        p0_projection = str(
            (
                generated_pack_record(by_code[ConditionCode.P0]),
                _manifest(by_code[ConditionCode.P0], "AT-P0", student_id=learner),
            )
        )
        assert _MUTATION_MARK not in p0_projection, f"{learner}: P1 rewrote P0's record"
        # Positive control: the personaliser really did run and really did scribble.
        assert _MUTATION_MARK in str(generated_pack_record(by_code[ConditionCode.P1]))
        # No learner sees another learner's personalisation.
        other = "STU-B" if learner == "STU-A" else "STU-A"
        assert other not in p0_projection

    # P0 is the approved base verbatim: same sections, in order, with the base's
    # own titles — every learner's copy alike.
    for learner in payloads_by_learner:
        p0_manifest = _manifest(payloads_by_learner[learner][ConditionCode.P0], "AT-P0")
        assert [step["title"] for step in p0_manifest["steps"]] == [
            section["title"] for section in pristine
        ]

    # Pinned, not endorsed: P0's request is built with the focal learner's states,
    # so its manifest records a personalisation_band per step even though P0's
    # profile forbids using learner state. P1's bands are identical, so the pair
    # stays blind — but a P0 artefact does carry state P0 never consumed.
    bands_by_code = {
        code: [step.get("personalisation_band") for step in _manifest(result, "AT-x")["steps"]]
        for code, result in payloads_by_learner["STU-A"].items()
    }
    assert bands_by_code[ConditionCode.P0] == bands_by_code[ConditionCode.P1]
    assert set(bands_by_code[ConditionCode.P0]) == {"remediate"}


@pytest.mark.asyncio
async def test_h2_does_not_record_or_commit_an_incomplete_learner_cohort() -> None:
    class _FailSecondLearner:
        async def generate(
            self,
            *,
            execution: H2ExecutionContext,
            learner: H2LearnerContext,
        ) -> H2LearnerResult:
            if learner.focal_learner_id == "STU-B":
                raise RuntimeError("personalisation failed")
            return H2LearnerResult(results={})

    plan = build_canary_plan(random.Random(83))
    base_sections = await _base_sections(plan)
    execution = H2ExecutionContext(
        execution_db_id=uuid.uuid4(),
        execution_id="EXE-1",
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        plan_version_id="LPV-1",
        session_plan=plan.view,
        base_sections=base_sections,
        base_pack_id="AT-C4",
        study_config=PILOT_ONE_LESSON_CONFIG,
        sources=plan.sources,
    )
    store = _RecordingStore()
    unit_of_work = _RecordingUnitOfWork(store)
    experiment = H2Experiment(
        learners=_FailSecondLearner(),
        open_transaction=unit_of_work,
    )

    with pytest.raises(RuntimeError, match="personalisation failed"):
        await experiment.run(
            experiment_input=H2ExperimentInput(
                execution=execution,
                learners=tuple(
                    _learner_ctx(base_sections, learner) for learner in ("STU-A", "STU-B")
                ),
            ),
        )

    assert store.batch_sizes == []
    assert unit_of_work.entries == 0
    assert unit_of_work.commits == 0


def test_grounded_figures_are_spliced_into_sections_as_copies() -> None:
    """A repair re-normalises the SAME unit, so two sections meet the same figure.

    Splicing the request's own block object in would put one mutable figure in two
    sections and in the request that produced them.
    """
    figure = SourceFigure(
        figure_id="fig1",
        variant="image",
        url="https://figures.example/one.png",
        caption="original caption",
        source_record_id="rec-1",
    )
    unit = SectionGenerationUnit(
        unit_id="step:s1",
        lesson_objective_id="lop01",
        objective_text="Objective",
        source_figures=[figure],
    )
    first = normalise_section(_empty_section("first"), unit)
    second = normalise_section(_empty_section("second"), unit)

    assert first.blocks[-1] is not second.blocks[-1]
    assert first.blocks[-1] is not figure
    first.blocks[-1].caption = "edited by the first section"
    assert second.blocks[-1].caption == "original caption"
    assert figure.caption == "original caption"
    assert not hasattr(figure, "lesson_objective_id")  # output identity never enters the request


def _empty_section(section_id: str) -> StudyPackSectionOutput:
    return StudyPackSectionOutput(
        section_id=section_id, title="t", lesson_objective_id="draft", blocks=[]
    )


# ===== H1: C4 forks C3's result object =====


@pytest.mark.asyncio
@pytest.mark.parametrize("seed", fuzz_seeds(19, 53))
async def test_c4_persist_cannot_reach_back_into_c3(
    seed: int,
) -> None:
    plan = build_canary_plan(random.Random(seed))
    store = _RecordingStore()
    unit_of_work = _RecordingUnitOfWork(store)
    experiment = H1Experiment(
        condition_packs=_generation(EchoModel()).condition_packs,
        open_transaction=unit_of_work,
    )
    await experiment.run(
        experiment_input=H1ExperimentInput(
            execution=H1ExecutionContext(
                execution_db_id=uuid.uuid4(),
                execution_id="EXE-1",
                experiment_id="EXP-1",
                lesson_id="LPV-1",
                plan_version_id="LPV-1",
                session_plan=plan.view,
                sources=plan.sources,
                study_config=PILOT_ONE_LESSON_CONFIG,
            )
        ),
    )

    by_code = dict(store.captured)
    c3_result = by_code[ConditionCode.C3]
    assert by_code[ConditionCode.C4] is c3_result  # the fork is deliberate

    before = (generated_pack_record(c3_result), _manifest(c3_result, "AT-C3"))
    c4_manifest = _manifest(by_code[ConditionCode.C4], "AT-C4")
    after = (generated_pack_record(c3_result), _manifest(c3_result, "AT-C3"))
    assert after == before, "projecting C4 mutated the shared generation result"

    assert c4_manifest["artefact_id"] == "AT-C4"
    assert c4_manifest["steps"] == before[1]["steps"]
    # C4 lands as `pending` and can be edited under the teacher gate; that edit
    # must not travel back into C3's frozen manifest.
    c4_manifest["steps"][0]["title"] = "teacher edited this"
    c4_manifest["steps"][0]["blocks"].clear()
    assert _manifest(c3_result, "AT-C3") == before[1]


# ===== failed-condition regeneration scope =====


@pytest.mark.asyncio
async def test_regenerator_only_touches_the_forked_family() -> None:
    """Regenerating C3 re-persists C3 + its fork C4, and nothing else.

    Every affected condition must carry the SAME fresh result: a fork borrowing a
    sibling's older pack would silently break the C3->C4 contrast.
    """
    plan = build_canary_plan(random.Random(71))
    store = _RecordingStore(
        target=ExperimentConditionRun(
            experiment_condition_run_id="RUN-C3-FAILED",
            execution_db_id=uuid.uuid4(),
            hypothesis=Hypothesis.H1.value,
            condition_code="C3",
            status=ConditionRunStatus.FAILED,
        )
    )
    complete = await regenerate_failed_condition(
        db=cast(AsyncSession, _FakeDB()),
        execution_db_id=uuid.uuid4(),
        execution_id="EXE-1",
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        plan_version_id="LPV-1",
        session_plan=plan.view,
        sources=plan.sources,
        study_config=PILOT_ONE_LESSON_CONFIG,
        condition_code=ConditionCode.C3,
        generator=_generation(EchoModel()).condition_packs,
        condition_runs=store,
    )

    assert complete is True
    assert [code for code, _ in store.captured] == [ConditionCode.C3, ConditionCode.C4]
    results = {id(result) for _, result in store.captured}
    assert len(results) == 1, "C4 must persist the freshly regenerated C3 result"
    assert store.replaced_codes == [ConditionCode.C3, ConditionCode.C4]
