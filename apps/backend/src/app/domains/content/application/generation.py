"""Generating one type of content from a frozen plan version."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.domain.types import Level


@dataclass(frozen=True)
class GenerationChoices:
    """What a teacher may choose about how a revision note is generated.

    ``pipeline`` names the generation code by date; ``sources`` names the expert content a
    note is grounded in. Each is the default when unset, and no other type takes either.
    """

    pipeline: str | None = None
    sources: str | None = None
    #: What the teacher asked for in their own words, for an engine type's first draft.
    instructions: str | None = None

    def made(self) -> bool:
        return self.pipeline is not None or self.sources is not None


class ContentGenerator(Protocol):
    """Generates content of a type and returns the new item's ID.

    ``type`` is the slug asked for: the engine builds every engine type, so it needs it.
    """

    def check(self, level: Level, choices: GenerationChoices) -> None:
        """Refuse, before any generation, what this type is never made as."""
        ...

    async def generate(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str,
        type: str,
        level: Level,
        choices: GenerationChoices,
    ) -> str: ...
