"""Personalise one approved study pack for a focal learner."""

import logging
from dataclasses import dataclass

from app.shared.session_plan_view import SessionPlanView

from ...conditions.policies import ConditionProfile
from ...generation.ports import SectionPersonaliser
from ...generation.prompt_provenance import capture_prompt_provenance
from ...request.h2.builder import H2StudyPackRequestBuilder
from ...request.schemas import (
    H2StudyPackRequest,
    ObjectiveLearnerState,
    SectionGenerationUnit,
    SessionSignals,
)
from ...request.sources import LessonSources
from ...section.evidence import scope_unit_evidence
from ...section.personalisation import PersonalisationOutcome, SectionPersonalisation
from ...section.schemas import StudyPackSectionOutput
from ...section.unit_index import SectionUnitIndex
from ..generated_pack import GeneratedStudyPack
from ..revision.finalise_pack import FinaliseStudyPack

logger = logging.getLogger(__name__)

SectionOutcome = tuple[StudyPackSectionOutput, PersonalisationOutcome]


@dataclass(frozen=True)
class PersonalisedSections:
    """The sections a learner's pack is assembled from, and how each one got there."""

    sections: list[StudyPackSectionOutput]
    outcomes: list[SectionPersonalisation]

    @classmethod
    def of(cls, resolved: list[SectionOutcome]) -> "PersonalisedSections":
        """Split each section from the record of how personalisation left it."""
        return cls(
            sections=[section for section, _ in resolved],
            outcomes=[
                SectionPersonalisation(
                    section_id=section.section_id,
                    lesson_objective_id=section.lesson_objective_id,
                    outcome=outcome,
                )
                for section, outcome in resolved
            ],
        )


def _unit_for_section(section: StudyPackSectionOutput) -> SectionGenerationUnit:
    return SectionGenerationUnit(
        unit_id=section.section_id,
        lesson_objective_id=section.lesson_objective_id,
        objective_text=section.title,
    )


def _wrote_something(section: StudyPackSectionOutput) -> bool:
    return any(block.block_type != "visual" for block in section.blocks)


def _resolve_section(
    base_section: StudyPackSectionOutput,
    personalised: StudyPackSectionOutput,
    focal_learner_id: str,
) -> SectionOutcome:
    """Take the personalised section, or the base one it failed to improve on."""
    if _wrote_something(personalised):
        return personalised, PersonalisationOutcome.PERSONALISED
    logger.warning(
        "P1 kept the base section: personalisation wrote no learner-facing block "
        "(learner=%s section=%s)",
        focal_learner_id,
        base_section.section_id,
    )
    return base_section, PersonalisationOutcome.EMPTY_RESULT


class PersonaliseLearnerPack:
    """Adapt approved base sections to one learner without changing objectives."""

    def __init__(
        self,
        *,
        personaliser: SectionPersonaliser,
        finalise: FinaliseStudyPack,
        request_builder: H2StudyPackRequestBuilder | None = None,
    ) -> None:
        self._personaliser = personaliser
        self._finalise = finalise
        self._request_builder = request_builder or H2StudyPackRequestBuilder()

    def build_request(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        learner_states: dict[str, ObjectiveLearnerState],
        base_pack_id: str,
        focal_learner_id: str,
        profile: ConditionProfile,
        session_signals: SessionSignals | None = None,
        sources: LessonSources,
    ) -> H2StudyPackRequest:
        """Build the reproducible H2 request used by both P0 and P1."""
        return self._request_builder.build(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            session_plan=session_plan,
            base_pack_id=base_pack_id,
            focal_learner_id=focal_learner_id,
            learner_states=learner_states,
            profile=profile,
            session_signals=session_signals,
            sources=sources,
        )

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
        session_signals: SessionSignals | None = None,
        sources: LessonSources,
    ) -> GeneratedStudyPack:
        """Personalise applicable sections and run the condition's revision policy."""
        request = self.build_request(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            session_plan=session_plan,
            base_pack_id=base_pack_id,
            focal_learner_id=focal_learner_id,
            learner_states=learner_states,
            profile=profile,
            session_signals=session_signals,
            sources=sources,
        )
        with capture_prompt_provenance() as prompt_trace:
            assembled = await self._personalised_sections(
                request=request,
                base_sections=base_sections,
                learner_states=learner_states,
                focal_learner_id=focal_learner_id,
            )
            result = await self._finalise.finalise(
                profile=profile,
                request=request,
                sections=assembled.sections,
                base_sections=base_sections,
            )
        return result.model_copy(
            update={
                "prompt_provenance": prompt_trace.snapshot(),
                "personalisation": assembled.outcomes,
            }
        )

    async def _personalised_sections(
        self,
        *,
        request: H2StudyPackRequest,
        base_sections: list[StudyPackSectionOutput],
        learner_states: dict[str, ObjectiveLearnerState],
        focal_learner_id: str,
    ) -> PersonalisedSections:
        """Adapt every section the learner has state for, recording what became of each."""
        units = SectionUnitIndex.of(request.units)
        resolved: list[SectionOutcome] = []
        for base_section in base_sections:
            state = learner_states.get(base_section.lesson_objective_id)
            if state is None:
                resolved.append((base_section, PersonalisationOutcome.NO_LEARNER_STATE))
                continue
            unit = scope_unit_evidence(
                units.resolve(base_section) or _unit_for_section(base_section),
                base_section,
            )
            personalised = await self._personaliser.personalise_section(
                request=request,
                unit=unit,
                base_section=base_section,
                learner_state=state,
            )
            resolved.append(_resolve_section(base_section, personalised, focal_learner_id))
        return PersonalisedSections.of(resolved)
