"""Orchestrate one conditioned H1 base pack."""

import asyncio

from app.shared.session_plan_view import SessionPlanView

from ...conditions.policies import ConditionProfile
from ...generation.ports import SectionGenerator
from ...generation.prompt_provenance import capture_prompt_provenance
from ...request.h1.builder import H1StudyPackRequestBuilder
from ...request.schemas import H1StudyPackRequest
from ...request.sources import LessonSources
from ..generated_pack import GeneratedStudyPack
from ..revision.finalise_pack import FinaliseStudyPack


class GenerateConditionPack:
    """Build, generate, and finalise the pack for one H1 condition."""

    def __init__(
        self,
        *,
        generator: SectionGenerator,
        finalise: FinaliseStudyPack,
        request_builder: H1StudyPackRequestBuilder | None = None,
    ) -> None:
        self._generator = generator
        self._finalise = finalise
        self._request_builder = request_builder or H1StudyPackRequestBuilder()

    async def generate(
        self,
        *,
        experiment_id: str,
        lesson_id: str,
        session_plan: SessionPlanView,
        profile: ConditionProfile,
        sources: LessonSources,
    ) -> GeneratedStudyPack:
        """Generate every section and run the condition's revision policy."""
        request: H1StudyPackRequest = self._request_builder.build(
            experiment_id=experiment_id,
            lesson_id=lesson_id,
            session_plan=session_plan,
            profile=profile,
            sources=sources,
        )
        with capture_prompt_provenance() as prompt_trace:
            sections = list(
                await asyncio.gather(
                    *(
                        self._generator.generate_section(request=request, unit=unit)
                        for unit in request.units
                    )
                )
            )
            result = await self._finalise.finalise(
                profile=profile,
                request=request,
                sections=sections,
            )
        return result.model_copy(update={"prompt_provenance": prompt_trace.snapshot()})
