"""StudyPackValidator — C3 / P1 deterministic checks (eval-plan §20)."""

from __future__ import annotations

from app.domains.experiments.application.study_pack_validator import StudyPackValidator
from app.domains.experiments.domain import ConditionCode, profile_for


def _pack(objectives, sections, references) -> dict:
    return {
        "lesson_plan_objectives": [{"lesson_objective_id": o} for o in objectives],
        "steps": [{"step_id": s, "lesson_objective_id": s_obj} for s, s_obj in sections],
        "references": references,
    }


def test_c3_all_checks_pass_for_well_formed_pack():
    pack = _pack(
        objectives=["lop01", "lop02"],
        sections=[("s1", "lop01"), ("s2", "lop02")],
        references=["Textbook p.12", "Textbook p.13"],
    )
    result = StudyPackValidator().validate(profile=profile_for(ConditionCode.C3), pack=pack)
    assert result.passed is True
    assert {c.check for c in result.checks} == {
        "objective_coverage",
        "scope_compliance",
        "source_refs_present",
        "source_refs_valid",
    }


def test_c3_fails_objective_coverage_when_section_missing():
    pack = _pack(
        objectives=["lop01", "lop02"],
        sections=[("s1", "lop01")],  # lop02 uncovered
        references=["Textbook p.12"],
    )
    result = StudyPackValidator().validate(profile=profile_for(ConditionCode.C3), pack=pack)
    assert result.passed is False
    coverage = next(c for c in result.checks if c.check == "objective_coverage")
    assert coverage.passed is False
    assert "lop02" in (coverage.message or "")


def test_c3_fails_source_refs_present_when_empty():
    pack = _pack(
        objectives=["lop01"],
        sections=[("s1", "lop01")],
        references=[],
    )
    result = StudyPackValidator().validate(profile=profile_for(ConditionCode.C3), pack=pack)
    present = next(c for c in result.checks if c.check == "source_refs_present")
    assert present.passed is False
    assert result.passed is False


def test_c3_scope_compliance_flags_out_of_scope_objective():
    pack = _pack(
        objectives=["lop01"],
        sections=[("s1", "lop01"), ("s2", "lopXX")],  # lopXX not declared
        references=["Textbook p.12"],
    )
    result = StudyPackValidator().validate(profile=profile_for(ConditionCode.C3), pack=pack)
    scope = next(c for c in result.checks if c.check == "scope_compliance")
    assert scope.passed is False
    assert "lopXX" in (scope.message or "")


def test_p1_objective_preservation_against_base_pack():
    base = _pack(["lop01", "lop02"], [("s1", "lop01"), ("s2", "lop02")], ["ref"])
    # candidate drops lop02
    candidate = _pack(["lop01"], [("s1", "lop01")], ["ref"])
    result = StudyPackValidator().validate(
        profile=profile_for(ConditionCode.P1), pack=candidate, base_pack=base
    )
    preservation = next(c for c in result.checks if c.check == "objective_preservation")
    assert preservation.passed is False
    assert "lop02" in (preservation.message or "")


def test_p1_preservation_passes_when_objectives_kept():
    base = _pack(["lop01", "lop02"], [("s1", "lop01"), ("s2", "lop02")], ["ref"])
    candidate = _pack(["lop01", "lop02"], [("s1", "lop01"), ("s2", "lop02")], ["ref"])
    result = StudyPackValidator().validate(
        profile=profile_for(ConditionCode.P1), pack=candidate, base_pack=base
    )
    assert result.passed is True


def test_validation_result_serialises():
    pack = _pack(["lop01"], [("s1", "lop01")], ["ref"])
    result = StudyPackValidator().validate(profile=profile_for(ConditionCode.C3), pack=pack)
    payload = result.to_json()
    assert "passed" in payload and "checks" in payload
    assert isinstance(payload["checks"], list)
