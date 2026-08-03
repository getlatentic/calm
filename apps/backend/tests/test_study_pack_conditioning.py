"""Unit tests for the conditioned study-pack spine (eval-plan §8-20).

These prove C0-C3 are *real executable differences* without touching the LLM or
DB: the request builder hands each condition a different request, and the
validator enforces the C3/P1 checks.
"""

from __future__ import annotations

from app.domains.experiments.domain.types import ConditionCode, Hypothesis
from app.domains.experiments.study_pack.profiles import (
    H1_CONDITION_PROFILES,
    H2_CONDITION_PROFILES,
    profile_for,
)
from app.domains.experiments.study_pack.request_builder import StudyPackConditionRequestBuilder
from app.domains.experiments.study_pack.requests import (
    StudyPackBlock,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.study_design import (
    PILOT_ONE_LESSON_CONFIG,
    PUBLICATION_CONFIG,
)
from app.domains.experiments.study_pack.validator import StudyPackValidator
from app.shared.session_plan_view import SessionPlanView

SESSION_PLAN_DICT = {
    "subject": "Mathematics",
    "grade": "JSS1",
    "topic": "Area of plane shapes",
    "subtopic": "Area",
    "theme": "Mensuration",
    "lesson_plan_objectives": [
        {"lesson_objective_id": "lop01", "objective_text": "Find the area of rectangles."},
        {"lesson_objective_id": "lop02", "objective_text": "Find the area of real-life objects."},
    ],
    "references": ["Textbook p.42: area = length x width", "Textbook p.43: worked example"],
    "instructional_materials": ["ruler", "grid paper"],
    "steps": [
        {
            "step_id": "s1",
            "step_kind": "core",
            "lesson_objective_id": "lop01",
            "title": "Rectangle area",
            "content": "Area equals length times width.",
            "instructional_type": "explanation",
            "estimated_minutes": 10,
            "activities": [
                {"who": "teacher", "what": "demonstrate"},
                {"who": "student", "what": "practise"},
            ],
        },
        {
            "step_id": "s2",
            "step_kind": "core",
            "lesson_objective_id": "lop02",
            "title": "Real-life area",
            "content": "Apply the formula to gardens.",
            "instructional_type": "practice",
            "estimated_minutes": 8,
            "activities": [
                {"who": "teacher", "what": "guide"},
                {"who": "student", "what": "solve"},
            ],
        },
        {"step_id": "s3", "step_kind": "evaluation", "title": "Exit", "content": "quiz"},
    ],
}

SESSION_PLAN = SessionPlanView.model_validate(SESSION_PLAN_DICT)

BUILDER = StudyPackConditionRequestBuilder()


def _h1_request(condition: ConditionCode):
    return BUILDER.build_h1_request(
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        session_plan=SESSION_PLAN,
        profile=profile_for(Hypothesis.H1, condition),
    )


def test_study_design_packet_counts() -> None:
    # H1 = lessons x main C-conditions (4: C0-C3; C4 is teacher-governance evidence,
    # not a rater packet — June-5 settled design); H2 = lessons x focal learners x P.
    assert PILOT_ONE_LESSON_CONFIG.expected_h1_packets() == 4
    assert PILOT_ONE_LESSON_CONFIG.expected_h2_packets() == 8
    assert PUBLICATION_CONFIG.expected_h1_packets() == 48
    assert PUBLICATION_CONFIG.expected_h2_packets() == 96


def test_c0_is_objective_only_no_evidence() -> None:
    request = _h1_request(ConditionCode.C0)
    assert len(request.units) == 2
    assert all(unit.unit_id.startswith("objective:") for unit in request.units)
    assert all(unit.step_content is None for unit in request.units)
    assert all(unit.source_evidence == [] for unit in request.units)


def test_c1_has_step_context_but_no_evidence() -> None:
    request = _h1_request(ConditionCode.C1)
    assert len(request.units) == 2  # only core steps
    assert all(unit.unit_id.startswith("step:") for unit in request.units)
    assert request.units[0].step_content == "Area equals length times width."
    assert request.units[0].activities[0].who == "teacher"
    assert all(unit.source_evidence == [] for unit in request.units)


def test_c2_adds_scoped_source_evidence() -> None:
    request = _h1_request(ConditionCode.C2)
    assert all(len(unit.source_evidence) == 2 for unit in request.units)
    assert request.units[0].source_evidence[0].source_ref == "REF-1"
    assert request.policy.require_source_refs is True
    assert request.policy.use_only_provided_sources is True


def test_c3_differs_from_c2_only_by_validation() -> None:
    c2 = profile_for(Hypothesis.H1, ConditionCode.C2)
    c3 = profile_for(Hypothesis.H1, ConditionCode.C3)
    assert c2.validation.enabled is False
    assert c3.validation.enabled is True
    assert c3.validation.retry_on_failure is True
    assert c2.context == c3.context and c2.retrieval == c3.retrieval


def test_c4_forks_c3_rather_than_regenerating() -> None:
    # C4 is a teacher-validation gate over C3's pack, not a fresh generation: it reuses
    # C3's generation result. C0-C3 each own their generation (no reuse).
    c4 = profile_for(Hypothesis.H1, ConditionCode.C4)
    assert c4.reuses_generation_from == ConditionCode.C3
    for code in (ConditionCode.C0, ConditionCode.C1, ConditionCode.C2, ConditionCode.C3):
        assert profile_for(Hypothesis.H1, code).reuses_generation_from is None


def test_h2_p0_reuse_p1_personalises() -> None:
    assert H2_CONDITION_PROFILES[ConditionCode.P0].personalisation.mode == "reuse_base"
    assert H2_CONDITION_PROFILES[ConditionCode.P1].personalisation.mode == "objective_indexed"
    assert H2_CONDITION_PROFILES[ConditionCode.P1].validation.enabled is True


def _good_sections() -> list[StudyPackSectionOutput]:
    return [
        StudyPackSectionOutput(
            section_id=f"sec-{obj}",
            title=f"Section {obj}",
            lesson_objective_id=obj,
            blocks=[
                StudyPackBlock(
                    block_id=f"b-{obj}",
                    block_type="explanation",
                    text="...",
                    lesson_objective_id=obj,
                    source_refs=["REF-1"],
                )
            ],
            source_refs=["REF-1"],
        )
        for obj in ("lop01", "lop02")
    ]


def test_validator_passes_on_good_c3_pack() -> None:
    request = _h1_request(ConditionCode.C3)
    result = StudyPackValidator().validate(
        profile=profile_for(Hypothesis.H1, ConditionCode.C3),
        sections=_good_sections(),
        request=request,
    )
    assert result.passed is True
    assert {check.check for check in result.checks} == {
        "objective_coverage",
        "scope_compliance",
        "source_refs_present",
        "source_refs_valid",
    }


def test_validator_fails_on_missing_objective() -> None:
    request = _h1_request(ConditionCode.C3)
    sections = _good_sections()[:1]  # drop lop02
    result = StudyPackValidator().validate(
        profile=profile_for(Hypothesis.H1, ConditionCode.C3),
        sections=sections,
        request=request,
    )
    assert result.passed is False
    coverage = next(c for c in result.checks if c.check == "objective_coverage")
    assert coverage.passed is False and "lop02" in coverage.details["missing"]


def test_validator_fails_on_invalid_source_ref() -> None:
    request = _h1_request(ConditionCode.C3)
    sections = _good_sections()
    sections[0].blocks[0].source_refs = ["REF-99"]
    sections[0].source_refs = ["REF-99"]
    result = StudyPackValidator().validate(
        profile=profile_for(Hypothesis.H1, ConditionCode.C3),
        sections=sections,
        request=request,
    )
    refs_valid = next(c for c in result.checks if c.check == "source_refs_valid")
    assert refs_valid.passed is False and "REF-99" in refs_valid.details["invalid_refs"]


def test_validator_objective_preservation_for_p1() -> None:
    request = _h1_request(ConditionCode.C3)  # reuse units for objectives
    base = _good_sections()
    candidate = _good_sections()[:1]  # personalisation dropped lop02
    result = StudyPackValidator().validate(
        profile=profile_for(Hypothesis.H2, ConditionCode.P1),
        sections=candidate,
        request=request,
        base_sections=base,
    )
    preservation = next(c for c in result.checks if c.check == "objective_preservation")
    assert preservation.passed is False and "lop02" in preservation.details["dropped"]


def test_h1_registry_is_consistent_and_includes_c4() -> None:
    # The registry is the single source of truth: each entry is keyed by its own
    # condition_code, so consumers can derive the set without hardcoding it. C4 adds the
    # teacher-validation gate over C3 — assert it's wired rather than pinning the full set,
    # so adding a future condition does not break this test.
    for code, profile in H1_CONDITION_PROFILES.items():
        assert profile.condition_code == code
    assert ConditionCode.C4 in H1_CONDITION_PROFILES
    assert H1_CONDITION_PROFILES[ConditionCode.C4].teacher_validation.enabled is True
    # Only C4 carries the teacher-validation gate; the runner lands C4 artefacts as
    # "pending" (teacher review queue) and C0-C3 as "approved" based on exactly this flag.
    for code in (ConditionCode.C0, ConditionCode.C1, ConditionCode.C2, ConditionCode.C3):
        assert H1_CONDITION_PROFILES[code].teacher_validation.enabled is False


def test_artefact_adapter_produces_valid_review_pack_manifest() -> None:
    from datetime import datetime, timezone

    from app.domains.artefacts.core.domain.types import ArtefactScope
    from app.domains.artefacts.types.post_class_review_pack.application.manifest_adapter import (
        sections_to_review_pack_manifest,
    )
    from app.domains.artefacts.types.post_class_review_pack.schemas import PostClassReviewPack
    from app.domains.experiments.study_pack.requests import LessonContextForGeneration

    manifest = sections_to_review_pack_manifest(
        sections=_good_sections(),
        artefact_id="AT-test",
        plan_version_id="LPV-1",
        scope=ArtefactScope.CLASS_LEVEL,
        lesson_context=LessonContextForGeneration(
            subject="Mathematics",
            grade_level="JSS1",
            topic="Area",
            lesson_objectives=["lop01", "lop02"],
        ),
        created_at=datetime(2026, 6, 1, tzinfo=timezone.utc),
        lesson_plan_objectives=[{"lesson_objective_id": "lop01", "objective_text": "..."}],
    )
    # The manifest must validate as a PostClassReviewPack so the rater UI renders it.
    pack = PostClassReviewPack.model_validate(manifest)
    assert len(pack.steps) == 2
    assert {step.lesson_objective_id for step in pack.steps} == {"lop01", "lop02"}
    assert all(block.type == "explanation" for step in pack.steps for block in step.blocks)
    assert "REF-1" in pack.steps[0].blocks[0].content  # source ref surfaced for raters


# --- scoped note evidence (C2+) -------------------------------------------------------
# The plan's own step content is withheld from C1 and re-enters at C2 as cited evidence
# for the one step it belongs to. Before this, `evidence_scope` was read nowhere: every
# unit got the same list built from `plan.references`, truncated to
# `max_evidence_items_per_unit` across the WHOLE plan.

_PLAN_WITH_NOTE = SessionPlanView.model_validate(
    {
        **SESSION_PLAN_DICT,
        "steps": [
            {
                **SESSION_PLAN_DICT["steps"][0],
                "blocks": [
                    {
                        "id": "s1:b1",
                        "type": "explanation",
                        "content": "A rectangle has four sides.",
                    },
                    {
                        "id": "s1:b2",
                        "type": "worked_example",
                        "problem": "Find the area of a 6cm by 4cm rectangle.",
                        "steps": [
                            {"label": "Solution", "content": "6 x 4 = 24 square centimetres."}
                        ],
                        "final_answer": "24 square centimetres",
                    },
                ],
            },
            {
                **SESSION_PLAN_DICT["steps"][1],
                "blocks": [
                    {"id": "s2:b1", "type": "explanation", "content": "Gardens are rectangles too."}
                ],
            },
            SESSION_PLAN_DICT["steps"][2],
        ],
    }
)


def _note_units(condition: ConditionCode):
    return BUILDER.build_h1_request(
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        session_plan=_PLAN_WITH_NOTE,
        profile=profile_for(Hypothesis.H1, condition),
    ).units


def test_c1_never_sees_the_note_even_when_the_plan_carries_one() -> None:
    assert all(not unit.source_evidence for unit in _note_units(ConditionCode.C1))


def test_c2_evidence_is_the_step_s_own_note_and_nothing_else() -> None:
    units = _note_units(ConditionCode.C2)
    assert [len(unit.source_evidence) for unit in units] == [1, 1]
    first, second = (unit.source_evidence[0] for unit in units)
    assert (first.source_ref, second.source_ref) == ("s1", "s2")
    # No cross-contamination: step 2's note must not reach step 1, nor the reverse.
    assert "Gardens" not in first.excerpt
    assert "rectangle has four sides" not in second.excerpt


def test_c2_evidence_keeps_a_worked_example_s_working() -> None:
    """A worked example holds its working in ``steps[].content``, not ``content``.

    Reading only ``content`` passed the problem statement and dropped every solution —
    on the field data that reduced ten worked perimeter examples to ten bare questions.
    """
    excerpt = _note_units(ConditionCode.C2)[0].source_evidence[0].excerpt
    assert "6 x 4 = 24 square centimetres." in excerpt
    assert "24 square centimetres" in excerpt


def test_source_refs_are_required_in_the_field_and_forbidden_in_the_prose() -> None:
    """C0/C1 carry no markers, so one leaking into C2's text identifies the condition."""
    summary = BUILDER.build_h1_request(
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        session_plan=_PLAN_WITH_NOTE,
        profile=profile_for(Hypothesis.H1, ConditionCode.C2),
    ).policy.instruction_summary
    assert "source_refs field" in summary
    assert "Never write a source marker" in summary
