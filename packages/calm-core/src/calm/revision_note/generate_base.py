"""Orchestrate one base review pack."""

import asyncio

from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.revision_note.domain.generated_review_pack import (
    GeneratedReviewPack,
)
from calm.revision_note.domain.generation_policy import (
    ReviewPackGenerationPolicy,
)
from calm.revision_note.prompt_provenance import (  # noqa: E501
    capture_prompt_provenance,
)
from calm.revision_note.request.base.builder import (
    BaseReviewPackRequestBuilder,
)
from calm.revision_note.request.schemas import (
    BaseReviewPackRequest,
)
from calm.revision_note.request.sources import (
    LessonSources,
)
from calm.revision_note.revision.finalise_pack import (
    FinaliseReviewPack,
)
from calm.revision_note.section_generation import (
    SectionGenerator,
)
from calm.specification.specification import ContentSpecification


class GenerateBaseReviewPack:
    """Build, generate, and finalise one base review pack."""

    def __init__(
        self,
        *,
        generator: SectionGenerator,
        finalise: FinaliseReviewPack,
        request_builder: BaseReviewPackRequestBuilder | None = None,
    ) -> None:
        self._generator = generator
        self._finalise = finalise
        self._request_builder = request_builder or BaseReviewPackRequestBuilder()

    async def generate(
        self,
        *,
        session_plan: SessionPlanView,
        policy: ReviewPackGenerationPolicy,
        sources: LessonSources,
        specification: ContentSpecification | None = None,
    ) -> GeneratedReviewPack:
        """Generate every section and run the condition's revision policy."""
        request: BaseReviewPackRequest = self._request_builder.build(
            session_plan=session_plan,
            policy=policy,
            sources=sources,
            specification=specification,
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
                policy=policy,
                request=request,
                sections=sections,
            )
        return result.model_copy(update={"prompt_provenance": prompt_trace.snapshot()})
