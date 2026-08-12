"""Validation-guided revision orchestration for conditioned study packs."""

from __future__ import annotations

from ...conditions.profiles import ConditionProfile
from ...generation.ports import SectionCritic, SectionGenerator, SectionRepairer, SectionReviser
from ...request.schemas import StudyPackRequest
from ...section.evidence import unit_for_p1_repair
from ...section.schemas import StudyPackSectionOutput
from ...section.unit_index import SectionUnitIndex
from ...validation.outcome import evaluate_validation
from ...validation.schemas import ValidationResult
from ...validation.structural import StudyPackStructuralValidator
from ..generated_pack import GeneratedStudyPack
from .decisions import (
    evaluate_revision,
    finding_counts,
    implicated_objectives,
    issue_messages,
    issues_for_section,
    select_repair_strategy,
)


class FinaliseStudyPack:
    """Validate and revise a pack until it passes or exhausts its retry budget."""

    def __init__(
        self,
        *,
        generator: SectionGenerator,
        repairer: SectionRepairer,
        critic: SectionCritic,
        validator: StudyPackStructuralValidator | None = None,
        reviser: SectionReviser | None = None,
    ) -> None:
        self._generator = generator
        self._repairer = repairer
        self._critic = critic
        self._validator = validator or StudyPackStructuralValidator()
        self._reviser = reviser

    async def finalise(
        self,
        *,
        profile: ConditionProfile,
        request: StudyPackRequest,
        sections: list[StudyPackSectionOutput],
        base_sections: list[StudyPackSectionOutput] | None = None,
    ) -> GeneratedStudyPack:
        """Validate and revise a generated pack under its condition profile."""
        if not profile.validation.enabled:
            return GeneratedStudyPack(request=request, sections=sections)

        validation = await self._validate(
            profile=profile,
            sections=sections,
            request=request,
            base_sections=base_sections,
        )
        first_pass = validation
        round_results = [validation]
        retries_completed = 0

        while True:
            decision = evaluate_revision(
                validation_passed=validation.passed,
                retry_on_failure=profile.validation.retry_on_failure,
                retries_completed=retries_completed,
                max_retries=profile.validation.max_retries,
            )
            if decision.action != "revise":
                break
            sections = await self._revise(
                profile=profile,
                request=request,
                sections=sections,
                validation=validation,
                base_sections=base_sections,
            )
            retries_completed += 1
            validation = await self._validate(
                profile=profile,
                sections=sections,
                request=request,
                base_sections=base_sections,
            )
            round_results.append(validation)

        return GeneratedStudyPack(
            request=request,
            sections=sections,
            validation=validation,
            validation_before_repair=first_pass,
            validation_rounds=round_results,
            repaired=retries_completed > 0,
        )

    async def _validate(
        self,
        *,
        profile: ConditionProfile,
        request: StudyPackRequest,
        sections: list[StudyPackSectionOutput],
        base_sections: list[StudyPackSectionOutput] | None,
    ) -> ValidationResult:
        structural = self._validator.validate(
            profile=profile,
            sections=sections,
            request=request,
            base_sections=base_sections,
        )
        critiques = await self._critic.review(
            request=request,
            sections=sections,
            checks=profile.validation.checks,
        )
        return evaluate_validation(structural=structural, critiques=critiques).as_result()

    async def _revise(
        self,
        *,
        profile: ConditionProfile,
        request: StudyPackRequest,
        sections: list[StudyPackSectionOutput],
        validation: ValidationResult,
        base_sections: list[StudyPackSectionOutput] | None,
    ) -> list[StudyPackSectionOutput]:
        issues = issue_messages(validation)
        if not issues:
            return sections

        implicated = implicated_objectives(validation, sections)
        counts = finding_counts(validation)
        units = SectionUnitIndex.of(request.units)
        base_by_section = {section.section_id: section for section in (base_sections or [])}
        section_ids = [section.lesson_objective_id for section in sections]
        revised: list[StudyPackSectionOutput] = []

        for section in sections:
            objective_id = section.lesson_objective_id
            unit = units.resolve(section)
            decision = select_repair_strategy(
                implicated=implicated is None or objective_id in implicated,
                finding_count=counts.get(objective_id, 0),
                max_patchable_findings=profile.execution.max_patchable_findings,
                has_unit=unit is not None,
                has_reviser=self._reviser is not None,
            )
            section_issues = issues_for_section(objective_id, section_ids, issues)

            if decision.strategy == "preserve":
                revised.append(section)
            elif decision.strategy == "regenerate":
                assert unit is not None
                constraints = "\n".join(f"- {issue}" for issue in section_issues)
                constrained = unit.model_copy(
                    update={
                        "objective_text": (
                            unit.objective_text
                            + "\n\nA previous draft of this section failed review. "
                            "Do not repeat these mistakes:\n" + constraints
                        )
                    }
                )
                revised.append(
                    await self._generator.generate_section(
                        request=request,
                        unit=constrained,
                    )
                )
            elif decision.strategy == "edit":
                assert self._reviser is not None
                revised.append(
                    await self._reviser.revise(
                        section=section,
                        findings=section_issues,
                    )
                )
            else:
                assert unit is not None
                if request.profile.personalisation.adapts_to_learner_state:
                    unit = unit_for_p1_repair(
                        unit,
                        base_by_section.get(section.section_id) or section,
                    )
                revised.append(
                    await self._repairer.repair_section(
                        request=request,
                        unit=unit,
                        failed_section=section,
                        issues=section_issues,
                    )
                )
        return revised
