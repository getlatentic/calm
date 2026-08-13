"""Personalise one approved study pack for a focal learner."""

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
from ...section.schemas import StudyPackSectionOutput
from ...section.unit_index import SectionUnitIndex
from ..generated_pack import GeneratedStudyPack
from ..revision.finalise_pack import FinaliseStudyPack


def _unit_for_section(section: StudyPackSectionOutput) -> SectionGenerationUnit:
    return SectionGenerationUnit(
        unit_id=section.section_id,
        lesson_objective_id=section.lesson_objective_id,
        objective_text=section.title,
    )


def _wrote_something(section: StudyPackSectionOutput) -> bool:
    return any(block.block_type != "visual" for block in section.blocks)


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
            units = SectionUnitIndex.of(request.units)
            sections: list[StudyPackSectionOutput] = []
            for base_section in base_sections:
                state = learner_states.get(base_section.lesson_objective_id)
                if state is None:
                    sections.append(base_section)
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
                sections.append(personalised if _wrote_something(personalised) else base_section)
            result = await self._finalise.finalise(
                profile=profile,
                request=request,
                sections=sections,
                base_sections=base_sections,
            )
        return result.model_copy(update={"prompt_provenance": prompt_trace.snapshot()})
