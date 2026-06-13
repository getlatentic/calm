"""The P1 provenance gate: generated problems must not claim textbook solutions.

Caught live by the prompt-evidence experiment (2026-06-11): the personaliser
stamped net-new practice problems with "verify your answer against the solution
in the textbook". The check allows the claim only where the teacher-approved
base section already makes it.
"""

from __future__ import annotations

from app.domains.experiments.domain.types import ConditionCode
from app.domains.experiments.study_pack.profiles import profile_for
from app.domains.experiments.study_pack.requests import (
    GenerationPolicyContext,
    LessonContextForGeneration,
    StudyPackBlock,
    StudyPackGenerationRequest,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.validator import StudyPackValidator
from app.shared.experiment_enums import Hypothesis


def _section(objective_id: str, text: str) -> StudyPackSectionOutput:
    return StudyPackSectionOutput(
        section_id=f"objective:{objective_id}",
        title="LCM",
        lesson_objective_id=objective_id,
        blocks=[
            StudyPackBlock(
                block_id="b1",
                block_type="practice",
                text=text,
                lesson_objective_id=objective_id,
            )
        ],
    )


def _request() -> StudyPackGenerationRequest:
    profile = profile_for(Hypothesis.H2, ConditionCode.P1)
    return StudyPackGenerationRequest(
        experiment_id="EXP-1",
        lesson_id="LPV-1",
        profile=profile,
        policy=GenerationPolicyContext(
            require_source_refs=False,
            use_only_provided_sources=True,
            preserve_lesson_objective=True,
            instruction_summary="",
        ),
        lesson_context=LessonContextForGeneration(
            subject="Mathematics", grade_level="JSS1", topic="LCM", lesson_objectives=[]
        ),
        units=[],
    )


def _validate(candidate_text: str, base_text: str):
    validator = StudyPackValidator()
    result = validator.validate(
        profile=profile_for(Hypothesis.H2, ConditionCode.P1),
        sections=[_section("lop01", candidate_text)],
        request=_request(),
        base_sections=[_section("lop01", base_text)],
    )
    return next(c for c in result.checks if c.check == "no_invented_source_claims")


def test_invented_textbook_solution_claim_fails() -> None:
    check = _validate(
        "Challenge: find the LCM of 14, 21 and 28. Verify your answer against "
        "the solution in the textbook.",
        "Practice: find the LCM of 4 and 6.",
    )
    assert not check.passed
    assert check.details["sections_with_invented_claims"] == ["lop01"]


def test_provenance_attribution_of_generated_items_fails() -> None:
    # Caught by the provenance audit: generated practice items attributed to
    # the textbook with phrasings the solution-claim patterns missed.
    for claim in (
        "The first three items are based on the textbook exercise on counting.",
        "This mirrors the textbook exercise (REF-3).",
        "All items are drawn from the textbook exercise set (REF-3).",
    ):
        check = _validate(f"Practice: 1. LCM of 8 and 20. {claim}",
                          "Practice: find the LCM of 4 and 6.")
        assert not check.passed, claim


def test_wide_gap_textbook_claim_fails() -> None:
    # Caught live by the eval harness: a phrasing wide enough to dodge the
    # original 3-word gap. Generated problems still must not be attributed
    # to the source.
    check = _validate(
        "Practice: 1. LCM of 8 and 20 -> 40. "
        "(Answers for the first two items are given in the textbook.)",
        "Practice: find the LCM of 4 and 6.",
    )
    assert not check.passed


def test_claim_inherited_from_approved_base_passes() -> None:
    check = _validate(
        "Practice: find the LCM of 4 and 6. Check your answers with the "
        "solutions provided in the textbook.",
        "Practice problems. Check answers with the solutions provided in the textbook.",
    )
    assert check.passed


def test_scrub_removes_claim_sentence_only() -> None:
    from app.domains.experiments.study_pack.validator import scrub_invented_source_claims

    candidate = _section(
        "lop01",
        "Compare numerators: 36 > 35 > 32. This mirrors the textbook exercise (REF-3). "
        "Arrange the fractions in descending order.",
    )
    base = _section("lop01", "Practice: find the LCM of 4 and 6.")
    scrubbed = scrub_invented_source_claims([candidate], [base])
    text = scrubbed[0].blocks[0].text
    assert "mirrors the textbook" not in text
    assert "Compare numerators: 36 > 35 > 32." in text
    assert "Arrange the fractions in descending order." in text

    # Inherited claims (base made them) are left alone.
    claiming_base = _section(
        "lop01", "Check answers with the solutions provided in the textbook."
    )
    untouched = scrub_invented_source_claims([candidate], [claiming_base])
    assert "mirrors the textbook" in untouched[0].blocks[0].text


def test_no_claim_passes() -> None:
    check = _validate(
        "Challenge: find the LCM of 14, 21 and 28 using the prime-factor method.",
        "Practice: find the LCM of 4 and 6.",
    )
    assert check.passed
