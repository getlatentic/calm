"""Content as stored, and where it and a class test's questions are read from."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.domain.types import ContentType, Level
from app.shared.json_types import JsonObject


@dataclass(frozen=True)
class ContentRecord:
    """A stored content item, without its body."""

    content_id: str
    type: ContentType
    level: Level
    plan_version_id: str
    student_id: str | None
    version: int
    review_status: str
    created_at: datetime | None
    #: The specification revision and pipeline version it was generated with, where recorded.
    provenance: JsonObject
    manifest: JsonObject
    #: Its lesson's study has concluded, so it can be read and never changed.
    read_only: bool = False


@dataclass(frozen=True)
class ContentItem:
    """A content item with its body, as a reader sees it."""

    record: ContentRecord
    content: JsonObject


class ContentRecords(Protocol):
    """The stored content."""

    async def get(self, db: AsyncSession, content_id: str) -> ContentRecord | None: ...

    async def find(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str | None,
        type: ContentType | None,
        level: Level | None,
        student_id: str | None,
    ) -> list[ContentRecord]: ...

    async def mark_changed(self, db: AsyncSession, content_id: str) -> None:
        """Record that the content changed: a new version, back to pending review."""
        ...

    async def concluded(self, db: AsyncSession, plan_version_id: str) -> bool:
        """Whether the lesson's study has concluded, leaving its record read-only."""
        ...


class ClassTestQuestions(Protocol):
    """A class test's questions, read from the rows grading uses."""

    async def content(self, db: AsyncSession, plan_version_id: str) -> JsonObject: ...
