"""Lesson sources available to review-pack generation."""

from __future__ import annotations

from dataclasses import dataclass

from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.revision_note.domain.expert_sources import ExpertSources
from calm.sources import Excerpts, reference_record_id


@dataclass(frozen=True)
class LessonSource:
    """One lesson-plan citation paired with the content it makes available."""

    citation: str
    content: str
    record_id: str | None = None


@dataclass(frozen=True)
class LessonSources:
    """The ordered sources resolved for one frozen lesson plan, and which expert content is read."""

    items: tuple[LessonSource, ...] = ()
    expert: ExpertSources = ExpertSources.LESSON_NOTE

    @classmethod
    def unresolved(cls, citations: list[str]) -> LessonSources:
        """Represent citations whose external content could not be resolved."""
        return cls(
            items=tuple(
                LessonSource(citation=citation, content=citation)
                for citation in citations
                if citation
            )
        )


async def resolve_lesson_sources(excerpts: Excerpts, plan: SessionPlanView) -> LessonSources:
    """Pair each lesson-plan citation with its passage, or with the citation when none is found."""
    citations = tuple(reference for reference in plan.references if reference)
    passages = await excerpts.excerpts_for(citations)
    sources: list[LessonSource] = []
    for citation in citations:
        record_id = reference_record_id(citation)
        content = passages.get(record_id, citation) if record_id else citation
        sources.append(LessonSource(citation=citation, record_id=record_id, content=content))
    return LessonSources(items=tuple(sources))
