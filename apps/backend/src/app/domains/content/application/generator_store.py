"""Where the generators of each content type are read from."""

from __future__ import annotations

from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.domain.generators import GeneratorBinding
from app.domains.content.domain.types import Level


class GeneratorBindings(Protocol):
    """The generators registered for a type at a level."""

    async def of(self, db: AsyncSession, slug: str, level: Level) -> list[GeneratorBinding]: ...
