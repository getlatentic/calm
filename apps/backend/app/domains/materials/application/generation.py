"""Generating one type of material from a frozen plan version."""

from __future__ import annotations

from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.materials.domain.types import Level


class MaterialGenerator(Protocol):
    """Generates one type of material and returns the new material's ID."""

    async def generate(
        self, db: AsyncSession, *, plan_version_id: str, level: Level, pipeline: str | None
    ) -> str: ...
