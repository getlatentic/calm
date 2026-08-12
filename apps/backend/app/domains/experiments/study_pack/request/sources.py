"""Lesson sources available to conditioned study-pack generation."""

from __future__ import annotations

from dataclasses import dataclass


@dataclass(frozen=True)
class LessonSource:
    """One lesson-plan citation paired with the content it makes available."""

    citation: str
    content: str
    record_id: str | None = None


@dataclass(frozen=True)
class LessonSources:
    """The ordered sources resolved for one frozen lesson plan."""

    items: tuple[LessonSource, ...] = ()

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
