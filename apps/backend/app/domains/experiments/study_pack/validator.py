"""Structural post-generation validation — the id-and-field half of C3/P1.

eval-plan §20. These run outside DSPy so the validated conditions are real
executable differences from their unvalidated siblings. Prose defects belong
to :mod:`critic`, which reports the same ``CheckResult`` into the same path.
"""

from __future__ import annotations

from collections.abc import Sequence

from pydantic import BaseModel, ConfigDict, Field

from app.domains.experiments.study_pack.profiles import (
    PROSE_CHECKS,
    ConditionProfile,
    ValidationCheck,
)
from app.domains.experiments.study_pack.requests import (
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.unit_lookup import UnitLookup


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
            "practice_is_checkable": lambda: self._practice_is_checkable(sections),
        }
        mine = [check for check in profile.validation.checks if check not in PROSE_CHECKS]
        missing = [check for check in mine if check not in dispatch]
        if missing:
            raise NotImplementedError(
                f"{profile.condition_code.value} declares {missing}: not a prose check the "
                "critic answers, and not implemented here either. A declared check with no "
                "implementation anywhere used to be dropped in silence and reported as a pass."
            )
        results = [dispatch[check]() for check in mine]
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
            # Every ref the request offered anywhere. Per-section allowances are
            # narrower, so this is the ceiling, and it survives an empty pack.
            details={"invalid_refs": invalid, "allowed_count": len(everything)},
        )

    def _practice_is_checkable(
        self,
        sections: list[StudyPackSectionOutput],
    ) -> CheckResult:
        """Every practice item carries the answer the learner checks it against.

        The brief has always said so; nothing could enforce it while the question and
        the answer were one paragraph of prose, and the model put the answer under its
        own question in 9 of 12 lesson/condition cells (issue #163). Now the answer is
        a field, this is a shape rather than a hope: an item with no answer, or a
        section with no practice at all, fails.
        """
        empty = sorted(
            item.item_id or section.section_id
            for section in sections
            for item in section.practice
            if not item.answer.strip()
        )
        without = sorted(section.section_id for section in sections if not section.practice)
        broken = empty + without
        return CheckResult(
            check="practice_is_checkable",
            passed=not broken,
            message=None if not broken else f"practice a learner cannot check: {broken}",
            details={"unanswered": empty, "sections_without_practice": without},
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
