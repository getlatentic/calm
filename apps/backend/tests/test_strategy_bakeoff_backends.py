"""No-LLM tests for the bake-off generation backends (architecture axis).

The LLM call is not exercised; these cover the deterministic glue: the monolithic
output->artifacts adapter, the synthetic cold-start record, and the backend factory.
"""

from __future__ import annotations

import pytest

from app.domains.artefacts.types.lesson_plan.drafting.domain.generation_inputs import (
    LessonCurriculumContext,
    LessonGenerationSession,
    PreparedGenerationInputs,
    TextbookRecordPayload,
    build_scope_context,
)
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import (
    AssessmentItem,
    CandidateKC,
    LessonPlanObjective,
    StepEvidencePlan,
)
from experiments.strategy_bakeoff.backends import (
    COLD_START_RECORD_ID,
    MonolithicScoredService,
    StagedScoredService,
    build_scored_service,
    synthetic_curriculum_record,
)
from experiments.strategy_bakeoff.monolithic_signature import (
    MonolithicArtifacts,
    adapt_prediction,
)


class _FakePrediction:
    """Stand-in for a dspy.Prediction with the monolithic output fields."""

    def __init__(self, **fields: object) -> None:
        self.__dict__.update(fields)


def _objective(oid: str, order: int) -> LessonPlanObjective:
    return LessonPlanObjective(
        lesson_objective_id=oid,
        objective_text=f"objective {oid}",
        objective_order=order,
        curriculum_objective_id=f"cur_{oid}",
        curriculum_objective_text=f"curriculum {oid}",
        kc_type="concept",
        kc_focus=f"focus {oid}",
    )


def _kc(oid: str) -> CandidateKC:
    return CandidateKC(
        kc_id=f"kc_{oid}",
        kc_type="concept",
        objective_text=f"objective {oid}",
        curriculum_objective_id=f"cur_{oid}",
        kc_focus=f"focus {oid}",
        supporting_record_ids=[COLD_START_RECORD_ID],
    )


def _evidence(oid: str) -> StepEvidencePlan:
    return StepEvidencePlan(
        lesson_objective_id=oid,
        selected_record_ids=[COLD_START_RECORD_ID],
        concept_record_ids=[COLD_START_RECORD_ID],
    )


def _inputs(records: list[TextbookRecordPayload]) -> PreparedGenerationInputs:
    session = LessonGenerationSession.model_validate(
        {
            "session_id": "s1",
            "subject": "Mathematics",
            "track": "core",
            "grade": "JSS1",
            "term": "First Term",
            "week": 1,
            "topic": "Fractions",
            "subtopic": "Convert fractions to decimals",
        }
    )
    curriculum = LessonCurriculumContext.model_validate(
        {
            "subject": "Mathematics",
            "track": "core",
            "grade": "JSS1",
            "term": "First Term",
            "week": 1,
            "topic": "Fractions",
            "subtopic": "Convert fractions to decimals",
            "theme": "Number",
            "entry_behaviour": ["knows fractions"],
            "instructional_materials": ["number cards"],
        }
    )
    return PreparedGenerationInputs(
        session=session,
        scope=build_scope_context(session),
        curriculum=curriculum,
        textbook_records=records,
        evidence_selection_strategy="cached",
    )


def test_adapt_prediction_maps_outputs_to_artifacts() -> None:
    prediction = _FakePrediction(
        lesson_plan_objectives=[_objective("lo1", 1), _objective("lo2", 2)],
        resolved_kcs=[_kc("lo1"), _kc("lo2")],
        step_evidence_plans=[_evidence("lo1"), _evidence("lo2")],
        core_steps=["core1", "core2"],
        global_steps="global_step_set",
        assessments=[
            AssessmentItem(
                kc_id="kc_lo1",
                question="q?",
                expected_answer="a",
                bloom_justification="recall",
            )
        ],
        misconceptions=["confuses numerator/denominator"],
    )
    artifacts = adapt_prediction(prediction, _inputs([]))

    assert isinstance(artifacts, MonolithicArtifacts)
    # list -> dict keyed by lesson_objective_id
    assert set(artifacts.step_evidence_plans) == {"lo1", "lo2"}
    # one evidence summary per objective
    assert len(artifacts.evidence_summaries) == 2
    assert {s["lesson_objective_id"] for s in artifacts.evidence_summaries} == {"lo1", "lo2"}
    # kc_plan pulls misconceptions from the prediction and context from curriculum
    assert artifacts.kc_plan.misconceptions == ["confuses numerator/denominator"]
    assert artifacts.kc_plan.theme == "Number"
    assert artifacts.kc_plan.instructional_materials == ["number cards"]
    # passthroughs
    assert artifacts.core_steps == ["core1", "core2"]
    assert len(artifacts.resolved_kcs) == 2
    assert len(artifacts.assessment_items) == 1


def test_synthetic_record_is_a_valid_curriculum_only_exposition() -> None:
    record = synthetic_curriculum_record(
        {"subtopic": "Sum of angles of a triangle"},
        {
            "subtopic": "Sum of angles of a triangle",
            "curriculum_objectives": [
                {"objective_text": "State that angles in a triangle sum to 180"},
                {"objective_text": "Find a missing angle"},
            ],
        },
    )
    assert record["record_id"] == COLD_START_RECORD_ID
    assert record["record_type"] == "exposition"
    # content is curriculum-derived, and the dict parses as a real record payload
    parsed = TextbookRecordPayload.model_validate(record)
    assert parsed.record_id == COLD_START_RECORD_ID
    assert "missing angle" in parsed.content


def test_synthetic_record_falls_back_when_no_objectives() -> None:
    record = synthetic_curriculum_record({"subtopic": "Topic X"}, {"subtopic": "Topic X"})
    assert "Topic X" in record["content"]


def test_factory_builds_each_architecture() -> None:
    assert isinstance(build_scored_service("staged", reasoning="cot"), StagedScoredService)
    assert isinstance(build_scored_service("staged", reasoning="predict"), StagedScoredService)
    assert isinstance(build_scored_service("monolithic", reasoning="cot"), MonolithicScoredService)


def test_factory_rejects_unwired_and_unknown_combinations() -> None:
    with pytest.raises(NotImplementedError):
        build_scored_service("staged", reasoning="react")  # multi-sig react: Phase 2
    with pytest.raises(ValueError):
        build_scored_service("nonsense", reasoning="cot")
    with pytest.raises(ValueError):
        build_scored_service("monolithic", reasoning="bogus")
