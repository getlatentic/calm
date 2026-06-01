"""Tests for objective-indexed learner state + section personalisation (M3).

Covers docs/learner-state-plan.md: band derivation from mastery thresholds
(0.50/0.75), the section-policy matrix + secondary modifiers, and the
LearnerStateService deriving one ObjectiveLearnerState per lesson objective from
the diagnostic results_json. No LLM, no DB.
"""

from __future__ import annotations

from types import SimpleNamespace

from app.domains.learner_state import (
    LearnerStateService,
    ObjectiveLearnerState,
    band_for_mastery,
    policy_for_objective_state,
)


def _profile() -> object:
    return SimpleNamespace(
        field_of_study=None,
        trade_subject=None,
        field_core_subjects=None,
        language_level="standard",
        pace_preference="slow",
        time_budget_minutes=20,
    )


# --- band derivation (docs §5) ---------------------------------------------


def test_band_thresholds():
    assert band_for_mastery(0.0) == "remediate"
    assert band_for_mastery(0.49) == "remediate"
    assert band_for_mastery(0.50) == "reinforce"
    assert band_for_mastery(0.74) == "reinforce"
    assert band_for_mastery(0.75) == "extend"
    assert band_for_mastery(1.0) == "extend"


# --- policy matrix + modifiers (docs §7) -----------------------------------


def test_policy_for_each_band():
    remediate = policy_for_objective_state(
        ObjectiveLearnerState(lesson_objective_id="o1", band="remediate")
    )
    assert remediate.explanation_support == "high"
    assert remediate.worked_example_policy == "required"
    assert remediate.practice_difficulty == "below_target"
    assert remediate.feedback_depth == "full"

    reinforce = policy_for_objective_state(
        ObjectiveLearnerState(lesson_objective_id="o1", band="reinforce")
    )
    assert reinforce.explanation_support == "medium"
    assert reinforce.practice_difficulty == "target"

    extend = policy_for_objective_state(
        ObjectiveLearnerState(lesson_objective_id="o1", band="extend")
    )
    assert extend.explanation_support == "low"
    assert extend.worked_example_policy == "omit"
    assert extend.practice_difficulty == "above_target"


def test_low_confidence_modifier_raises_support_even_for_extend():
    state = ObjectiveLearnerState(lesson_objective_id="o1", band="extend", confidence="low")
    policy = policy_for_objective_state(state)
    # modifier overrides the band baseline upward
    assert policy.explanation_support == "high"
    assert policy.hint_policy == "required"


def test_high_difficulty_and_misconception_modifiers():
    state = ObjectiveLearnerState(
        lesson_objective_id="o1",
        band="reinforce",
        perceived_difficulty="high",
        misconception_code="place-value",
    )
    policy = policy_for_objective_state(state)
    assert policy.feedback_depth == "full"
    assert policy.misconception_repair is True


# --- service derivation (docs §5, §12) -------------------------------------


def test_service_derives_objective_states_from_score_ratio():
    svc = LearnerStateService()
    results = {
        "objectives": [
            {"lesson_objective_id": "lop01", "score": 1, "max_score": 4},  # 0.25 -> remediate
            {"lesson_objective_id": "lop02", "score": 3, "max_score": 4},  # 0.75 -> extend
            {
                "lesson_objective_id": "lop03",
                "mastery_score": 0.6,
                "confidence": "low",
                "misconception_code": "carry",
                "perceived_difficulty": "high",
                "evidence_refs": ["item-1"],
            },
        ]
    }
    state = svc.build(
        student_id="ST-1",
        student_profile=_profile(),
        diagnostic_id="DIA-1",
        diagnostic_results=results,
    )
    by_id = {s.lesson_objective_id: s for s in state.objective_states}
    assert by_id["lop01"].band == "remediate"
    assert by_id["lop01"].mastery_score == 0.25
    assert by_id["lop02"].band == "extend"
    assert by_id["lop03"].band == "reinforce"
    assert by_id["lop03"].confidence == "low"
    assert by_id["lop03"].misconception_code == "carry"
    assert by_id["lop03"].evidence_refs == ["item-1"]
    # preferences still flow through
    assert state.preferences.pace_preference == "slow"


def test_service_no_diagnostic_yields_empty_objective_states():
    svc = LearnerStateService()
    state = svc.build(student_id="ST-1", student_profile=_profile())
    assert state.objective_states == []
    assert state.mastered_step_ids == []


def test_service_still_parses_legacy_mastered_step_ids():
    svc = LearnerStateService()
    state = svc.build(
        student_id="ST-1",
        student_profile=_profile(),
        diagnostic_results={"mastered_step_ids": ["step-1", "step-2"]},
    )
    assert state.mastered_step_ids == ["step-1", "step-2"]
    assert state.objective_states == []


def test_objective_state_lookup_helper():
    svc = LearnerStateService()
    state = svc.build(
        student_id="ST-1",
        student_profile=_profile(),
        diagnostic_results={
            "objectives": [{"lesson_objective_id": "lop01", "score": 0, "max_score": 4}]
        },
    )
    found = state.objective_state_for("lop01")
    assert found is not None and found.band == "remediate"
    assert state.objective_state_for("missing") is None
