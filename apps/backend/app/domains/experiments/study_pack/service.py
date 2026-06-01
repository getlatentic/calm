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
    StudyPackSectionOutput,
)
from app.domains.experiments.study_pack.validator import (
    StudyPackValidator,
    ValidationResult,
)
from app.shared.json_types import JsonObject


class ConditionedGenerationResult(BaseModel):
    """The reproducible output of one conditioned generation."""

    model_config = ConfigDict(extra="forbid")

    request: StudyPackGenerationRequest
    sections: list[StudyPackSectionOutput]
    validation: ValidationResult | None = None
    repaired: bool = False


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
        session_plan: JsonObject,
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
        session_plan: JsonObject,
        base_sections: list[StudyPackSectionOutput],
        learner_states: dict[str, ObjectiveLearnerState],
        base_pack_id: str,
        focal_learner_id: str,
        profile: ConditionProfile,
    ) -> ConditionedGenerationResult:
        """H2/P1: personalise each base section under the learner state, preserving objectives."""
        request = self.builder.build_h2_request(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            session_plan=session_plan,
            base_pack_id=base_pack_id,
            focal_learner_id=focal_learner_id,
            learner_states=learner_states,
            profile=profile,
        )
        base_by_objective = {section.lesson_objective_id: section for section in base_sections}
        sections: list[StudyPackSectionOutput] = []
        for unit in request.units:
            base_section = base_by_objective.get(unit.lesson_objective_id)
            state = unit.objective_learner_state
            if base_section is None:
                continue
            if state is None:
                sections.append(base_section)  # no evidence to personalise -> preserve base
                continue
            sections.append(
                await self.personaliser.personalise_section(
                    request=request,
                    unit=unit,
                    base_section=base_section,
                    learner_state=state,
                )
            )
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
