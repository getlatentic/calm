"""Executable condition profiles + profile-driven conditioning (M4).

Proves C0-C3 are real executable differences (not labels): the session-plan
mutation is DERIVED from each profile's policies, and every condition serialises
its exact condition_profile_json for reproducibility (eval-plan §23).
"""

from __future__ import annotations

from app.domains.experiments.application.service import ExperimentApplicationService
from app.domains.experiments.domain import (
    H1_CONDITION_PROFILES_BY_CODE,
    PILOT_ONE_LESSON_CONFIG,
    PUBLICATION_CONFIG,
    ConditionCode,
    profile_for,
)


def _session_plan() -> dict:
    return {
        "curriculum_objectives": [
            {"curriculum_objective_id": "co-1", "objective_text": "x", "objective_order": 1}
        ],
        "lesson_plan_objectives": [{"lesson_objective_id": "lop01"}],
        "theme": "Geometry",
        "references": ["Textbook p.12"],
        "instructional_materials": ["ruler"],
        "entry_behaviour": ["knows multiplication"],
        "steps": [
            {
                "step_id": "s1",
                "step_kind": "core",
                "content": "core content",
                "blocks": [{"type": "explanation"}],
                "teacher_activities": ["explain"],
                "student_activities": ["listen"],
            },
            {"step_id": "s2", "step_kind": "evaluation", "content": "check"},
        ],
    }


def _condition(code: ConditionCode) -> dict:
    svc = ExperimentApplicationService()
    return svc._conditioned_session_plan(_session_plan(), profile_for(code))


def test_c0_strips_everything_to_objective_only():
    out = _condition(ConditionCode.C0)
    assert out["references"] == []
    assert out["instructional_materials"] == []
    assert out["theme"] is None
    core = next(s for s in out["steps"] if s["step_kind"] == "core")
    assert core["content"] == ""
    assert core["blocks"] == []
    assert core["teacher_activities"] == []


def test_c1_keeps_steps_but_drops_textbook_grounding():
    out = _condition(ConditionCode.C1)
    # lesson-step structure preserved
    core = next(s for s in out["steps"] if s["step_kind"] == "core")
    assert core["content"] == "core content"
    assert core["blocks"] == [{"type": "explanation"}]
    # but no explicit textbook grounding yet
    assert out["references"] == []
    assert out["instructional_materials"] == []


def test_c2_and_c3_keep_full_grounded_plan():
    for code in (ConditionCode.C2, ConditionCode.C3):
        out = _condition(code)
        assert out["references"] == ["Textbook p.12"]
        assert out["instructional_materials"] == ["ruler"]
        assert out["theme"] == "Geometry"


def test_profiles_serialise_for_reproducibility():
    c3 = profile_for(ConditionCode.C3)
    payload = c3.to_json()
    assert payload["condition_code"] == "C3"
    assert payload["retrieval"]["enabled"] is True
    assert payload["validation"]["enabled"] is True
    assert "objective_coverage" in payload["validation"]["checks"]
    # P1 carries personalisation mode
    p1 = profile_for(ConditionCode.P1).to_json()
    assert p1["personalisation"]["mode"] == "objective_indexed"
    # P0 reuses base, no LLM
    p0 = profile_for(ConditionCode.P0).to_json()
    assert p0["personalisation"]["mode"] == "reuse_base"


def test_h1_profiles_progressively_add_capability():
    c0 = H1_CONDITION_PROFILES_BY_CODE[ConditionCode.C0]
    c1 = H1_CONDITION_PROFILES_BY_CODE[ConditionCode.C1]
    c2 = H1_CONDITION_PROFILES_BY_CODE[ConditionCode.C2]
    c3 = H1_CONDITION_PROFILES_BY_CODE[ConditionCode.C3]
    assert c0.context.generation_unit == "objective"
    assert c1.context.generation_unit == "lesson_step" and not c1.retrieval.enabled
    assert c2.retrieval.enabled and not c2.validation.enabled
    assert c3.retrieval.enabled and c3.validation.enabled and c3.validation.retry_on_failure


def test_study_design_packet_counts():
    assert PILOT_ONE_LESSON_CONFIG.expected_h1_packets == 4
    assert PILOT_ONE_LESSON_CONFIG.expected_h2_packets == 8
    assert PUBLICATION_CONFIG.expected_h1_packets == 48
    assert PUBLICATION_CONFIG.expected_h2_packets == 96
