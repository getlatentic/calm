"""Generating one type of content from a frozen plan version."""

from __future__ import annotations

from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.domain.types import Level


class ContentGenerator(Protocol):
    """Generates one type of content and returns the new item's ID."""

    async def generate(
        self, db: AsyncSession, *, plan_version_id: str, level: Level, pipeline: str | None
    ) -> str: ...
