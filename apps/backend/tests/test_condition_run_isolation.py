"""Cross-run contamination between condition runs of one execution.

The sibling suite ``test_condition_leakage_downstream`` asks whether a single
condition's pack can contain material that condition forbids. This one asks the
other half: can one condition run reach into another's record?

Three places share mutable state by design:

* ``run_h2_for_learner`` reads ONE ``H2ExecutionContext.base_sections`` list for
  every H2 condition AND every focal learner, and persists only after all of them
  have generated.
* ``run_h1`` hands C4 the very same ``ConditionedGenerationResult`` object as C3
  (the fork is deliberate — the teacher gate must be applied to C3's actual pack),
  so two ``_persist_run`` calls project one object.
* ``regenerate_condition`` deletes and re-persists a condition plus everything
  that forks it.

Each test drives the real runner (persistence faked, no DB) and asserts that
nothing one run does is observable in another's persisted projection.
"""

from __future__ import annotations

import random
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from types import SimpleNamespace
from typing import Any, cast

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.types import ArtefactScope
from app.domains.experiments.domain.types import ConditionCode, ConditionRunStatus, Hypothesis
from app.domains.experiments.study_pack import runner as runner_mod
from app.domains.experiments.study_pack.artefact_projection import (
    pack_payload,
    review_pack_manifest,
)
from app.domains.experiments.study_pack.generation import normalise_section
from app.domains.experiments.study_pack.profiles import profile_for
from app.domains.experiments.study_pack.requests import (
    ObjectiveLearnerState,
    StudyPackBlock,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.runner import (
    ConditionedExperimentRunner,
    H2ExecutionContext,
    H2LearnerContext,
    _RunPersistencePayload,
)
from app.domains.experiments.study_pack.service import ConditionedStudyPackService
from app.domains.experiments.study_pack.study_design import PILOT_ONE_LESSON_CONFIG
from tests.condition_leakage_support import (
    CanaryPlan,
    EchoModel,
    SilentCritic,
    build_canary_plan,
    fuzz_seeds,
)

_CREATED_AT = datetime(2026, 8, 10, tzinfo=timezone.utc)
_MUTATION_MARK = "SCRIBBLED-BY-P1"


class _FakeDB:
    """Session stand-in: ``_persist_run`` is faked, so no statement ever runs."""

    def add(self, obj: object) -> None:
        raise AssertionError("_persist_run is faked; db.add must not run")

    async def commit(self) -> None:
        return None

    def begin_nested(self) -> Any:
        @asynccontextmanager
        async def _noop() -> Any:
            yield None

        return _noop()


def _service(model: EchoModel) -> ConditionedStudyPackService:
    return ConditionedStudyPackService(
        generator=cast(Any, model),
        personaliser=cast(Any, model),
        critic=cast(Any, SilentCritic()),
    )


def _capture(runner: ConditionedExperimentRunner, monkeypatch: pytest.MonkeyPatch) -> list:
    """Replace ``_persist_run`` with a recorder of (condition_code, result)."""
    captured: list[tuple[ConditionCode, Any]] = []

    def _fake_persist(*, db: object, payload: _RunPersistencePayload) -> SimpleNamespace:
        captured.append((payload.condition_code, payload.result))
        return SimpleNamespace(
            experiment_condition_run_id=f"run:{payload.condition_code.value}",
            condition_code=payload.condition_code.value,
        )

    monkeypatch.setattr(runner, "_persist_run", _fake_persist)
    return captured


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
    future in-place normalisation — and for the real hazard that the runner used
    to expose: P0's record and every later learner read the same objects.
    """

    async def personalise_section(
        self,
        *,
        request: StudyPackGenerationRequest,
        unit: StudyPackGenerationUnit,
        base_section: StudyPackSectionOutput,
        learner_state: ObjectiveLearnerState,
    ) -> StudyPackSectionOutput:
        base_section.title = f"{_MUTATION_MARK} {self.marker}"
        base_section.blocks.append(
            StudyPackBlock(
                block_id=f"{_MUTATION_MARK}-{self.marker}",
                block_type="explanation",
                text=f"{_MUTATION_MARK} {self.marker}",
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
    result = await _service(EchoModel()).generate_base(
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        session_plan=plan.view,
        profile=profile_for(Hypothesis.H1, ConditionCode.C3),
        source_excerpts=plan.source_excerpts,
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
    seed: int, monkeypatch: pytest.MonkeyPatch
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
        source_excerpts=plan.source_excerpts,
    )

    payloads_by_learner: dict[str, dict[ConditionCode, Any]] = {}
    for learner in ("STU-A", "STU-B"):
        runner = ConditionedExperimentRunner(_service(_ScribblingPersonaliser(marker=learner)))
        captured = _capture(runner, monkeypatch)
        await runner.run_h2_for_learner(
            db=cast(AsyncSession, _FakeDB()),
            execution_ctx=execution_ctx,
            learner_ctx=_learner_ctx(base_sections, learner),
        )
        payloads_by_learner[learner] = dict(captured)

    # The execution's approved base pack is untouched by any learner's run.
    assert [section.model_dump(mode="json") for section in base_sections] == pristine

    for learner, by_code in payloads_by_learner.items():
        p0_projection = str(
            (
                pack_payload(by_code[ConditionCode.P0]),
                _manifest(by_code[ConditionCode.P0], "AT-P0", student_id=learner),
            )
        )
        assert _MUTATION_MARK not in p0_projection, f"{learner}: P1 rewrote P0's record"
        # Positive control: the personaliser really did run and really did scribble.
        assert _MUTATION_MARK in str(pack_payload(by_code[ConditionCode.P1]))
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


def test_grounded_figures_are_spliced_into_sections_as_copies() -> None:
    """A repair re-normalises the SAME unit, so two sections meet the same figure.

    Splicing the request's own block object in would put one mutable figure in two
    sections and in the request that produced them.
    """
    figure = StudyPackBlock(
        block_id="fig1",
        block_type="visual",
        lesson_objective_id="",
        variant="image",
        url="https://figures.example/one.png",
        caption="original caption",
        source_record_id="rec-1",
    )
    unit = StudyPackGenerationUnit(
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
    assert figure.lesson_objective_id == ""  # the request's unit is left alone


def _empty_section(section_id: str) -> StudyPackSectionOutput:
    return StudyPackSectionOutput(
        section_id=section_id, title="t", lesson_objective_id="draft", blocks=[]
    )


# ===== H1: C4 forks C3's result object =====


@pytest.mark.asyncio
@pytest.mark.parametrize("seed", fuzz_seeds(19, 53))
async def test_c4_persist_cannot_reach_back_into_c3(
    seed: int, monkeypatch: pytest.MonkeyPatch
) -> None:
    plan = build_canary_plan(random.Random(seed))
    runner = ConditionedExperimentRunner(_service(EchoModel()))
    captured = _capture(runner, monkeypatch)
    monkeypatch.setattr(
        runner_mod, "resolve_reference_excerpts", _stub_excerpts(plan.source_excerpts)
    )
    await runner.run_h1(
        db=cast(AsyncSession, _FakeDB()),
        execution_db_id=uuid.uuid4(),
        execution_id="EXE-1",
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        plan_version_id="LPV-1",
        session_plan=plan.view,
        study_config=PILOT_ONE_LESSON_CONFIG,
    )

    by_code = dict(captured)
    c3_result = by_code[ConditionCode.C3]
    assert by_code[ConditionCode.C4] is c3_result  # the fork is deliberate

    before = (pack_payload(c3_result), _manifest(c3_result, "AT-C3"))
    c4_manifest = _manifest(by_code[ConditionCode.C4], "AT-C4")
    after = (pack_payload(c3_result), _manifest(c3_result, "AT-C3"))
    assert after == before, "projecting C4 mutated the shared generation result"

    assert c4_manifest["artefact_id"] == "AT-C4"
    assert c4_manifest["steps"] == before[1]["steps"]
    # C4 lands as `pending` and can be edited under the teacher gate; that edit
    # must not travel back into C3's frozen manifest.
    c4_manifest["steps"][0]["title"] = "teacher edited this"
    c4_manifest["steps"][0]["blocks"].clear()
    assert _manifest(c3_result, "AT-C3") == before[1]


def _stub_excerpts(excerpts: dict[str, str]) -> Any:
    async def _resolve(db: object, references: list[str]) -> dict[str, str]:
        return dict(excerpts)

    return _resolve


# ===== regenerate_condition scope =====


class _Scalars:
    def __init__(self, items: list[Any]) -> None:
        self._items = items

    def first(self) -> Any:
        return self._items[0] if self._items else None

    def all(self) -> list[Any]:
        return list(self._items)


class _CannedResultDB(_FakeDB):
    """Replays canned SELECT results in call order and records deletes."""

    def __init__(self, results: list[list[Any]]) -> None:
        self._results = list(results)
        self.statements: list[Any] = []
        self.deleted: list[Any] = []

    async def execute(self, statement: Any) -> Any:
        self.statements.append(statement)
        return SimpleNamespace(scalars=lambda: _Scalars(self._results.pop(0)))

    async def delete(self, obj: Any) -> None:
        self.deleted.append(obj)

    async def flush(self) -> None:
        return None


@pytest.mark.asyncio
async def test_regenerate_condition_only_touches_the_forked_family(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    """Regenerating C3 re-persists C3 + its fork C4, and nothing else.

    Every affected condition must carry the SAME fresh result: a fork borrowing a
    sibling's older pack would silently break the C3->C4 contrast.
    """
    plan = build_canary_plan(random.Random(71))
    stale = [SimpleNamespace(condition_code=code) for code in ("C3", "C4")]
    db = _CannedResultDB(
        [
            [SimpleNamespace(condition_code="C3", status=ConditionRunStatus.FAILED)],
            stale,
            [],  # nothing still failed afterwards
        ]
    )
    runner = ConditionedExperimentRunner(_service(EchoModel()))
    captured = _capture(runner, monkeypatch)
    monkeypatch.setattr(
        runner_mod, "resolve_reference_excerpts", _stub_excerpts(plan.source_excerpts)
    )

    complete = await runner.regenerate_condition(
        db=cast(AsyncSession, db),
        execution_db_id=uuid.uuid4(),
        execution_id="EXE-1",
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        plan_version_id="LPV-1",
        session_plan=plan.view,
        study_config=PILOT_ONE_LESSON_CONFIG,
        condition_code=ConditionCode.C3,
    )

    assert complete is True
    assert [code for code, _ in captured] == [ConditionCode.C3, ConditionCode.C4]
    results = {id(result) for _, result in captured}
    assert len(results) == 1, "C4 must persist the freshly regenerated C3 result"
    assert db.deleted == stale
    # The DELETE is scoped to the fork family; the frozen conditions are not named.
    deleted_scope = str(db.statements[1].compile(compile_kwargs={"literal_binds": True}))
    assert "'C3'" in deleted_scope and "'C4'" in deleted_scope
    assert "'C0'" not in deleted_scope and "'C2'" not in deleted_scope
