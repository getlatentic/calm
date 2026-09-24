"""A material as stored, and where materials and a class test's questions are read from."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.materials.domain.types import Level, MaterialType
from app.shared.json_types import JsonObject


@dataclass(frozen=True)
class MaterialRecord:
    """A stored material, without its content."""

    material_id: str
    type: MaterialType
    level: Level
    plan_version_id: str
    student_id: str | None
    version: int
    review_status: str
    created_at: datetime | None
    #: The specification revision and pipeline version it was generated with, where recorded.
    provenance: JsonObject
    manifest: JsonObject


@dataclass(frozen=True)
class Material:
    """A material with its content, as a reader sees it."""

    record: MaterialRecord
    content: JsonObject


class MaterialRecords(Protocol):
    """The stored materials."""

    async def get(self, db: AsyncSession, material_id: str) -> MaterialRecord | None: ...

    async def find(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str | None,
        type: MaterialType | None,
        level: Level | None,
        student_id: str | None,
    ) -> list[MaterialRecord]: ...

    async def mark_changed(self, db: AsyncSession, material_id: str) -> None:
        """Record that the content changed: a new version, back to pending review."""
        ...


class ClassTestQuestions(Protocol):
    """A class test's questions, read from the rows grading uses."""

    async def content(self, db: AsyncSession, plan_version_id: str) -> JsonObject: ...
