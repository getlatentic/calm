"""Per-condition conditioned generation: build request -> generate -> validate -> repair.

eval-plan §20-21 (per-condition core). This is the reusable unit the experiment
runner calls once per H1 condition and once per H2/P1 (focal learner). It returns
the generated sections together with the validation result and the exact request
used, so the runner can persist a fully reproducible condition run.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict

from app.domains.experiments.study_pack.generation import (
    ExperimentStudyPackPersonaliser,
    StudyPackSectionGenerator,
)
from app.domains.experiments.study_pack.profiles import ConditionProfile
from app.domains.experiments.study_pack.request_builder import StudyPackConditionRequestBuilder
from app.domains.experiments.study_pack.requests import (
    ObjectiveLearnerState,
    StudyPackGenerationRequest,
    StudyPackGenerationUnit,
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.validator import (
    StudyPackValidator,
    ValidationResult,
)
from app.shared.session_plan_view import SessionPlanView


class ConditionedGenerationResult(BaseModel):
    """The reproducible output of one conditioned generation."""

    model_config = ConfigDict(extra="forbid")

    request: StudyPackGenerationRequest
    sections: list[StudyPackSectionOutput]
    validation: ValidationResult | None = None
    repaired: bool = False


def _unit_for_section(section: StudyPackSectionOutput) -> StudyPackGenerationUnit:
    """Minimal generation unit when no lesson-step unit maps to a base section."""
    return StudyPackGenerationUnit(
        unit_id=section.section_id,
        lesson_objective_id=section.lesson_objective_id,
        objective_text=section.title,
    )


def _issue_messages(validation: ValidationResult) -> list[str]:
    return [
        f"{check.check}: {check.message}"
        for check in validation.checks
        if not check.passed and check.message
    ]


class ConditionedStudyPackService:
    """Generates one condition's pack with the profile-declared validation/retry."""

    def __init__(
        self,
        *,
        builder: StudyPackConditionRequestBuilder | None = None,
        generator: StudyPackSectionGenerator | None = None,
        personaliser: ExperimentStudyPackPersonaliser | None = None,
        validator: StudyPackValidator | None = None,
    ) -> None:
        self.builder = builder or StudyPackConditionRequestBuilder()
        self.generator = generator or StudyPackSectionGenerator()
        self.personaliser = personaliser or ExperimentStudyPackPersonaliser()
        self.validator = validator or StudyPackValidator()

    async def generate_base(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        profile: ConditionProfile,
    ) -> ConditionedGenerationResult:
        """H1 (C0-C3): build the request, generate every section, validate + repair."""
        request = self.builder.build_h1_request(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            session_plan=session_plan,
            profile=profile,
        )
        sections = await self.generator.generate_pack(request=request)
        return await self._finalise(profile=profile, request=request, sections=sections)

    async def personalise(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        base_sections: list[StudyPackSectionOutput],
        learner_states: dict[str, ObjectiveLearnerState],
        base_pack_id: str,
        focal_learner_id: str,
        profile: ConditionProfile,
    ) -> ConditionedGenerationResult:
        """H2/P1: personalise each base section under the learner state, preserving objectives."""
        # pylint: disable=duplicate-code
        # The same seven H2 request inputs are threaded into build_h2_request from
        # the P0 (runner) and P1 (here) call sites; bundling them into the signature
        # would not improve clarity.
        request = self.builder.build_h2_request(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            session_plan=session_plan,
            base_pack_id=base_pack_id,
            focal_learner_id=focal_learner_id,
            learner_states=learner_states,
            profile=profile,
        )
        # Personalise per BASE section (the unit of an approved pack), not per
        # lesson-step: this preserves every base objective regardless of how many
        # steps map to it. Each section keeps the base unless the learner has a
        # state for that objective.
        units_by_objective: dict[str, StudyPackGenerationUnit] = {}
        for unit in request.units:
            units_by_objective.setdefault(unit.lesson_objective_id, unit)
        sections: list[StudyPackSectionOutput] = []
        for base_section in base_sections:
            state = learner_states.get(base_section.lesson_objective_id)
            if state is None:
                sections.append(base_section)  # no learner state -> preserve base
                continue
            unit = units_by_objective.get(base_section.lesson_objective_id) or _unit_for_section(
                base_section
            )
            personalised = await self.personaliser.personalise_section(
                request=request,
                unit=unit,
                base_section=base_section,
                learner_state=state,
            )
            # Never emit an empty personalised section — preserve the base content.
            sections.append(personalised if personalised.blocks else base_section)
        return await self._finalise(
            profile=profile, request=request, sections=sections, base_sections=base_sections
        )

    async def _finalise(
        self,
        *,
        profile: ConditionProfile,
        request: StudyPackGenerationRequest,
        sections: list[StudyPackSectionOutput],
        base_sections: list[StudyPackSectionOutput] | None = None,
    ) -> ConditionedGenerationResult:
        if not profile.validation.enabled:
            return ConditionedGenerationResult(request=request, sections=sections)

        validation = self.validator.validate(
            profile=profile, sections=sections, request=request, base_sections=base_sections
        )
        repaired = False
        if not validation.passed and profile.validation.retry_on_failure:
            sections = await self._repair(request=request, sections=sections, validation=validation)
            validation = self.validator.validate(
                profile=profile, sections=sections, request=request, base_sections=base_sections
            )
            repaired = True
        return ConditionedGenerationResult(
            request=request, sections=sections, validation=validation, repaired=repaired
        )

    async def _repair(
        self,
        *,
        request: StudyPackGenerationRequest,
        sections: list[StudyPackSectionOutput],
        validation: ValidationResult,
    ) -> list[StudyPackSectionOutput]:
        issues = _issue_messages(validation)
        if not issues:
            return sections
        units_by_objective = {unit.lesson_objective_id: unit for unit in request.units}
        repaired: list[StudyPackSectionOutput] = []
        for section in sections:
            unit = units_by_objective.get(section.lesson_objective_id)
            if unit is None:
                repaired.append(section)
                continue
            repaired.append(
                await self.generator.repair_section(
                    request=request, unit=unit, failed_section=section, issues=issues
                )
            )
        return repaired
