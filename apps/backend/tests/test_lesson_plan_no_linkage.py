"""No-LLM tests for the no-linkage (curriculum_only) generation layer (Phase 10B).

Covers the deterministic pieces: the one-call prediction -> WholeLessonArtifacts
adapter, and cold-start synthetic-record injection in prepare_generation_inputs.
The monolithic + refine loop itself is verified by the live smoke.
"""

from __future__ import annotations

from types import SimpleNamespace

import pytest

from app.domains.artefacts.types.lesson_plan.drafting.domain.generation_inputs import (
    COLD_START_RECORD_ID,
    LessonCurriculumContext,
    LessonGenerationSession,
    PreparedGenerationInputs,
    build_scope_context,
    prepare_generation_inputs,
)
from app.domains.artefacts.types.lesson_plan.drafting.infrastructure.dspy.modules.whole_lesson_generator import (  # noqa: E501
    WholeLessonArtifacts,
    WholeLessonGenerationModule,
    adapt_whole_plan_prediction,
)
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import (
    LessonPlanObjective,
    StepEvidencePlan,
)

_SESSION_CTX = {
    "session_id": "s1",
    "subject": "Mathematics",
    "track": "core",
    "grade": "JSS1",
    "term": "First Term",
    "week": 1,
    "topic": "Angles",
    "subtopic": "Sum of angles of a triangle",
}
_CURRICULUM_CTX = {
    "subject": "Mathematics",
    "track": "core",
    "grade": "JSS1",
    "term": "First Term",
    "week": 1,
    "topic": "Angles",
    "subtopic": "Sum of angles of a triangle",
    "curriculum_objectives": [
        {"objective_text": "State that the angles of a triangle sum to 180 degrees"},
    ],
    "instructional_materials": ["protractor"],
}


def _request() -> PreparedGenerationInputs:
    session = LessonGenerationSession.model_validate(_SESSION_CTX)
    curriculum = LessonCurriculumContext.model_validate(
        {**_CURRICULUM_CTX, "curriculum_objectives": [], "theme": "Geometry"}
    )
    return PreparedGenerationInputs(
        session=session,
        scope=build_scope_context(session),
        curriculum=curriculum,
        textbook_records=[],
        evidence_selection_strategy="cached",
        grounding_mode="curriculum_only",
    )


def _objective(oid: str) -> LessonPlanObjective:
    return LessonPlanObjective(
        lesson_objective_id=oid,
        objective_text=f"objective {oid}",
        objective_order=1,
        curriculum_objective_id=f"co-{oid}",
        curriculum_objective_text=f"curriculum {oid}",
        kc_type="concept",
        kc_focus=f"focus {oid}",
    )


def test_adapt_whole_plan_prediction_maps_outputs() -> None:
    prediction = SimpleNamespace(
        lesson_plan_objectives=[_objective("o1")],
        resolved_kcs=["kc1"],
        step_evidence_plans=[
            StepEvidencePlan(
                lesson_objective_id="o1",
                selected_record_ids=[COLD_START_RECORD_ID],
                concept_record_ids=[COLD_START_RECORD_ID],
            )
        ],
        core_steps=["core1"],
        global_steps="global_set",
        assessments=["assess1"],
        misconceptions=["m1"],
    )
    artifacts = adapt_whole_plan_prediction(prediction, _request())
    assert isinstance(artifacts, WholeLessonArtifacts)
    assert set(artifacts.step_evidence_plans) == {"o1"}  # list -> dict by lesson_objective_id
    assert len(artifacts.evidence_summaries) == 1
    assert artifacts.kc_plan.misconceptions == ["m1"]
    assert artifacts.kc_plan.theme == "Geometry"
    assert artifacts.kc_plan.instructional_materials == ["protractor"]


def test_cold_start_injects_synthetic_record_for_curriculum_only() -> None:
    inputs = prepare_generation_inputs(
        session_context=_SESSION_CTX,
        curriculum_context=_CURRICULUM_CTX,
        reference_context=[],  # no records
        requested_strategy=None,
        default_strategy="cached",
        grounding_mode="curriculum_only",
    )
    ids = [r.record_id for r in inputs.textbook_records]
    assert ids == [COLD_START_RECORD_ID]
    # content is curriculum-derived
    assert "180" in inputs.textbook_records[0].content


def test_whole_lesson_module_defaults_to_unoptimized() -> None:
    module = WholeLessonGenerationModule()
    assert module.optimized_loaded is False


def test_whole_lesson_module_loads_bundled_gepa_program() -> None:
    baseline = WholeLessonGenerationModule().writer.predict.signature.instructions
    module = WholeLessonGenerationModule(use_optimized=True)
    assert module.optimized_loaded is True
    optimized = module.writer.predict.signature.instructions
    # Loading swaps in the GEPA-optimized (instruction-only) prompt.
    assert optimized != baseline
    assert len(optimized) > len(baseline)


def test_whole_lesson_module_missing_optimized_artifact_raises(tmp_path) -> None:
    with pytest.raises(FileNotFoundError, match="GEPA-optimized program not found"):
        WholeLessonGenerationModule(
            use_optimized=True,
            optimized_program_path=str(tmp_path / "does_not_exist.json"),
        )


def test_no_records_without_curriculum_only_still_raises() -> None:
    # manual_linkage + no records is a genuine error (the guard stays).
    with pytest.raises(ValueError, match="requires_textbook_records"):
        prepare_generation_inputs(
            session_context=_SESSION_CTX,
            curriculum_context=_CURRICULUM_CTX,
            reference_context=[],
            requested_strategy=None,
            default_strategy="cached",
            grounding_mode="manual_linkage",
        )
