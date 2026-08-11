"""Deterministic post-generation validation — the C3/P1 enforcement layer.

eval-plan §20. These checks run *outside* DSPy so that the validated conditions
(C3, P1) are real executable differences from their unvalidated siblings (C2, P0):
a pack that fails is retried/repaired, and the result is persisted for the paper.
"""

from __future__ import annotations

import re
from collections.abc import Sequence

from pydantic import BaseModel, ConfigDict, Field

from app.domains.experiments.study_pack.profiles import ConditionProfile, ValidationCheck
from app.domains.experiments.study_pack.requests import (
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.unit_lookup import UnitLookup

# Claims that content/answers/solutions come from the source material. A
# personalised section may only make such a claim if its APPROVED base section
# already does. Pattern history (each clause earned by a caught failure):
# "verify your answer against the solution in the textbook" (prompt-evidence
# experiment), "answers for the first two items are given in the textbook"
# (eval harness, wide word gap), "items are based on / mirror the textbook
# exercise" (provenance audit, 2026-06-11).
_SOURCE_SOLUTION_CLAIM = re.compile(
    r"(?:solution|answer)s?\s+(?:[\w'-]+\s+){0,8}?(?:in|from)\s+the\s+(?:textbook|source)"
    r"|(?:check|verify|compare)\s+(?:[\w'-]+\s+){0,8}?(?:against|with|in|using)\s+the\s+"
    r"(?:textbook|source)"
    r"|(?:drawn from|taken from|based on|mirrors?|echoe?s?)\s+the\s+textbook"
    r"|textbook\s+(?:exercise|solution|answer|activity)",
    re.IGNORECASE,
)


class CheckResult(BaseModel):
    """Outcome of a single validation check."""

    model_config = ConfigDict(extra="forbid")

    check: ValidationCheck
    passed: bool
    message: str | None = None
    details: dict = Field(default_factory=dict)


class ValidationResult(BaseModel):
    """Aggregate validation outcome for a generated/personalised pack."""

    model_config = ConfigDict(extra="forbid")

    passed: bool
    checks: list[CheckResult]


def _unit_refs(units: Sequence[StudyPackGenerationUnit]) -> set[str]:
    """Every source_ref the given units carried."""
    return {
        evidence.source_ref
        for unit in units
        for evidence in unit.source_evidence
        if evidence.source_ref
    }


def _section_source_refs(section: StudyPackSectionOutput) -> set[str]:
    refs = set(section.source_refs)
    for block in section.blocks:
        refs.update(block.source_refs)
    return {ref for ref in refs if ref}


def _section_text(section: StudyPackSectionOutput) -> str:
    return "\n".join(block.text for block in section.blocks if block.text)


def _claims_source_solution(section: StudyPackSectionOutput) -> bool:
    return bool(_SOURCE_SOLUTION_CLAIM.search(_section_text(section)))


_SENTENCE_BOUNDARY = re.compile(r"(?<=[.!?])\s+")


def _drop_claim_sentences(text: str) -> str:
    """Remove every sentence containing a source-provenance claim.

    The claims are always meta-commentary about where content came from
    ("This mirrors the textbook exercise."), never instructional content, so
    sentence-level removal is safe.
    """
    cleaned_lines = []
    for line in text.split("\n"):
        sentences = _SENTENCE_BOUNDARY.split(line)
        kept = [s for s in sentences if not _SOURCE_SOLUTION_CLAIM.search(s)]
        cleaned_lines.append(" ".join(kept))
    return "\n".join(cleaned_lines)


def scrub_invented_source_claims(
    sections: list[StudyPackSectionOutput],
    base_sections: list[StudyPackSectionOutput] | None,
) -> list[StudyPackSectionOutput]:
    """Deterministic last resort after LLM repair: delete the claim sentences.

    Applied only to sections whose APPROVED base never made such a claim
    (the same allowance as the check). The LLM repair pass keeps the text
    coherent when it works; this guarantees no invented provenance ships when
    it doesn't.
    """
    base_allows = {
        section.lesson_objective_id: _claims_source_solution(section)
        for section in (base_sections or [])
    }
    scrubbed: list[StudyPackSectionOutput] = []
    for section in sections:
        if not _claims_source_solution(section) or base_allows.get(
            section.lesson_objective_id, False
        ):
            scrubbed.append(section)
            continue
        clean = section.model_copy(deep=True)
        for block in clean.blocks:
            if block.text and _SOURCE_SOLUTION_CLAIM.search(block.text):
                block.text = _drop_claim_sentences(block.text)
        scrubbed.append(clean)
    return scrubbed


class StudyPackValidator:
    """Runs the checks declared by a condition profile against a generated pack."""

    def validate(
        self,
        *,
        profile: ConditionProfile,
        sections: list[StudyPackSectionOutput],
        request: StudyPackGenerationRequest,
        base_sections: list[StudyPackSectionOutput] | None = None,
    ) -> ValidationResult:
        """Evaluate every check the profile enables; pass iff all pass."""
        dispatch = {
            "objective_coverage": lambda: self._objective_coverage(sections, request),
            "scope_compliance": lambda: self._scope_compliance(sections, request),
            "source_refs_present": lambda: self._source_refs_present(sections),
            "source_refs_valid": lambda: self._source_refs_valid(sections, request),
            "objective_preservation": lambda: self._objective_preservation(sections, base_sections),
            "no_invented_source_claims": lambda: self._no_invented_source_claims(
                sections, base_sections
            ),
        }
        results = [dispatch[check]() for check in profile.validation.checks if check in dispatch]
        return ValidationResult(passed=all(item.passed for item in results), checks=results)

    def _objective_coverage(
        self,
        sections: list[StudyPackSectionOutput],
        request: StudyPackGenerationRequest,
    ) -> CheckResult:
        expected = {unit.lesson_objective_id for unit in request.units}
        covered = {section.lesson_objective_id for section in sections}
        missing = sorted(expected - covered)
        return CheckResult(
            check="objective_coverage",
            passed=not missing,
            message=None if not missing else f"missing objectives: {missing}",
            details={"missing": missing},
        )

    def _scope_compliance(
        self,
        sections: list[StudyPackSectionOutput],
        request: StudyPackGenerationRequest,
    ) -> CheckResult:
        allowed = {unit.lesson_objective_id for unit in request.units}
        extra = sorted({section.lesson_objective_id for section in sections} - allowed)
        return CheckResult(
            check="scope_compliance",
            passed=not extra,
            message=None if not extra else f"out-of-scope objectives: {extra}",
            details={"out_of_scope": extra},
        )

    def _source_refs_present(
        self,
        sections: list[StudyPackSectionOutput],
    ) -> CheckResult:
        missing = sorted(
            section.lesson_objective_id for section in sections if not _section_source_refs(section)
        )
        return CheckResult(
            check="source_refs_present",
            passed=not missing,
            message=None if not missing else f"sections without source refs: {missing}",
            details={"sections_without_refs": missing},
        )

    def _source_refs_valid(
        self,
        sections: list[StudyPackSectionOutput],
        request: StudyPackGenerationRequest,
    ) -> CheckResult:
        """Each section may cite only the evidence ITS unit was shown.

        Under objective-scoped retrieval two units hold different excerpts, so
        judging every section against the union would accept a section citing a
        source it never saw. A section that maps to no unit is judged against
        the union — an unattributable section cannot be scoped any tighter.
        """
        units = UnitLookup.of(request.units)
        everything = _unit_refs(request.units)
        per_section: dict[str, list[str]] = {}
        for section in sections:
            unit = units.resolve(section)
            allowed = _unit_refs([unit]) if unit is not None else everything
            unexpected = sorted(_section_source_refs(section) - allowed)
            if unexpected:
                per_section[section.section_id or section.lesson_objective_id] = unexpected
        invalid = sorted({ref for refs in per_section.values() for ref in refs})
        return CheckResult(
            check="source_refs_valid",
            passed=not invalid,
            message=(
                None
                if not invalid
                else f"refs not in the evidence the section was shown: {per_section}"
            ),
            details={"invalid_refs": invalid, "allowed_count": len(allowed)},
        )

    def _objective_preservation(
        self,
        sections: list[StudyPackSectionOutput],
        base_sections: list[StudyPackSectionOutput] | None,
    ) -> CheckResult:
        base_objectives = {section.lesson_objective_id for section in (base_sections or [])}
        candidate_objectives = {section.lesson_objective_id for section in sections}
        dropped = sorted(base_objectives - candidate_objectives)
        return CheckResult(
            check="objective_preservation",
            passed=not dropped,
            message=None if not dropped else f"dropped base objectives: {dropped}",
            details={"dropped": dropped},
        )

    def _no_invented_source_claims(
        self,
        sections: list[StudyPackSectionOutput],
        base_sections: list[StudyPackSectionOutput] | None,
    ) -> CheckResult:
        """A candidate may claim a textbook/source solution only if its base did.

        Net-new generated problems must not be attributed to the source material
        ("verify your answer against the solution in the textbook"). The teacher-
        approved base is the allowance: if it already directs students to the
        textbook's solutions, the personalised section may keep doing so.
        """
        base_claims = {
            section.lesson_objective_id: _claims_source_solution(section)
            for section in (base_sections or [])
        }
        # The repair model can only delete what it can find — name the exact
        # offending phrases, not just the section (caught 2026-06-11: a
        # section-level message left repair unable to fix any of 5 claims).
        invented: dict[str, list[str]] = {}
        for section in sections:
            if base_claims.get(section.lesson_objective_id, False):
                continue
            snippets = [
                match.group(0) for match in _SOURCE_SOLUTION_CLAIM.finditer(_section_text(section))
            ]
            if snippets:
                invented[section.lesson_objective_id] = snippets
        message = None
        if invented:
            quoted = "; ".join(
                f"{objective}: " + ", ".join(f"'{s}'" for s in snippets)
                for objective, snippets in sorted(invented.items())
            )
            message = (
                "generated content is attributed to the textbook/source — delete or "
                f"rewrite the sentences containing these exact phrases: {quoted}"
            )
        return CheckResult(
            check="no_invented_source_claims",
            passed=not invented,
            message=message,
            details={"sections_with_invented_claims": sorted(invented)},
        )
