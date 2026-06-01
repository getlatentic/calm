"""No-LLM tests for M3 objective-indexed personalisation (model + policy).

The LLM personaliser itself (StudyPackPersonaliser) is verified by manual review;
these tests pin the deterministic pieces: per-objective state derivation from the
diagnostic, band thresholds, and the section-policy mapping + modifiers.
"""

from __future__ import annotations

from app.domains.artefacts.types.post_class_review_pack.application.personalisation import (
    policy_for_objective_state,
)
from app.domains.learner_state.application.service import LearnerStateService
from app.domains.learner_state.domain.models import ObjectiveLearnerState


def _state(**kwargs) -> ObjectiveLearnerState:
    base = {"lesson_objective_id": "lop01", "band": "reinforce"}
    base.update(kwargs)
    return ObjectiveLearnerState(**base)


def test_derives_objective_states_with_bands_from_mastery() -> None:
    results = {
        "objectives": [
            {
                "lesson_objective_id": "lop01",
                "score": 1,
                "max_score": 4,
                "confidence": "low",
                "misconception_code": "area-perimeter-confusion",
            },
            {"lesson_objective_id": "lop02", "score": 4, "max_score": 4, "confidence": "high"},
            {"lesson_objective_id": "lop03", "score": 5, "max_score": 8},  # 0.625 -> reinforce
        ]
    }
    state = LearnerStateService().build(
        student_id="s1", student_profile=object(), diagnostic_id="d1", diagnostic_results=results
    )
    by_id = {o.lesson_objective_id: o for o in state.objective_states}
    assert by_id["lop01"].band == "remediate"
    assert by_id["lop01"].mastery_score == 0.25
    assert by_id["lop01"].misconception_code == "area-perimeter-confusion"
    assert by_id["lop01"].confidence == "low"
    assert by_id["lop02"].band == "extend"
    assert by_id["lop02"].mastery_score == 1.0
    assert by_id["lop03"].band == "reinforce"  # 0.50 <= 0.625 < 0.75


def test_band_thresholds_are_inclusive_at_boundaries() -> None:
    svc = LearnerStateService()
    half = svc.build(
        student_id="s",
        student_profile=object(),
        diagnostic_results={
            "objectives": [{"lesson_objective_id": "o", "score": 1, "max_score": 2}]
        },
    ).objective_states[0]
    three_q = svc.build(
        student_id="s",
        student_profile=object(),
        diagnostic_results={
            "objectives": [{"lesson_objective_id": "o", "score": 3, "max_score": 4}]
        },
    ).objective_states[0]
    assert half.band == "reinforce"  # exactly 0.50 -> reinforce
    assert three_q.band == "extend"  # exactly 0.75 -> extend


def test_no_objectives_yields_empty_states() -> None:
    state = LearnerStateService().build(
        student_id="s1", student_profile=object(), diagnostic_results={"mastered_step_ids": []}
    )
    assert state.objective_states == []


def test_policy_remediate_maximises_support_and_repairs_misconception() -> None:
    policy = policy_for_objective_state(
        _state(band="remediate", misconception_code="area-perimeter-confusion")
    )
    assert policy.explanation_support == "high"
    assert policy.worked_example_policy == "required"
    assert policy.practice_difficulty == "below_target"
    assert policy.hint_policy == "required"
    assert policy.feedback_depth == "full"
    assert policy.misconception_repair is True


def test_policy_extend_minimises_support() -> None:
    policy = policy_for_objective_state(_state(band="extend", confidence="high"))
    assert policy.explanation_support == "low"
    assert policy.worked_example_policy == "omit"
    assert policy.practice_difficulty == "above_target"
    assert policy.misconception_repair is False


def test_low_confidence_modifier_lifts_support() -> None:
    policy = policy_for_objective_state(_state(band="reinforce", confidence="low"))
    assert policy.explanation_support == "high"  # lifted from medium by low confidence
    assert policy.hint_policy == "required"


def test_high_difficulty_modifier_caps_practice_and_deepens_feedback() -> None:
    policy = policy_for_objective_state(_state(band="extend", perceived_difficulty="high"))
    assert policy.feedback_depth == "full"
    assert policy.practice_difficulty == "target"  # above_target capped to target
