"""Where lesson notes are read from and written to, named as ports."""

from __future__ import annotations

from datetime import datetime
from typing import Protocol

from calm.json_types import JsonObject
from calm.lesson_note.domain.note import LessonNote
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.specification.types import ArtefactReviewStatus
from calm.versions import VersionHistory
from sqlalchemy.ext.asyncio import AsyncSession


class StoredLessonNote(Protocol):
    """A persisted lesson note as the routes read it."""

    artefact_id: str
    artefact_type: str
    scope: str
    plan_version_id: str
    manifest: JsonObject
    artefact_refs: JsonObject | None
    review_status: ArtefactReviewStatus
    reviewed_at: datetime | None
    created_at: datetime
    version: int


class LessonNotes(Protocol):
    """Plans to write notes for, and the notes written for them."""

    async def plan(self, db: AsyncSession, plan_version_id: str) -> SessionPlanView | None: ...

    async def add(
        self,
        db: AsyncSession,
        note: LessonNote,
        artefact_refs: JsonObject,
        *,
        chat_id: str | None = None,
        parts: JsonObject | None = None,
    ) -> StoredLessonNote:
        """Store a new note, made in ``chat_id`` from a draft's ``parts``; the caller commits."""
        ...

    async def latest(self, db: AsyncSession, plan_version_id: str) -> StoredLessonNote | None: ...

    async def get(self, db: AsyncSession, artefact_id: str) -> StoredLessonNote | None: ...

    async def history(self, db: AsyncSession, artefact_id: str) -> VersionHistory | None:
        """The note's versions and the approved one; none when there is no such note."""
        ...

    async def version_body(
        self, db: AsyncSession, artefact_id: str, number: int
    ) -> JsonObject | None: ...

    async def revise(  # noqa: PLR0913  (a version, and where it was made from)
        self,
        db: AsyncSession,
        artefact_id: str,
        manifest: JsonObject,
        *,
        summary: str | None,
        based_on: int | None = None,
        chat_id: str | None = None,
        parts: JsonObject | None = None,
    ) -> int:
        """Add a version of the note made from ``based_on``, from a draft's ``parts``; its number.

        The caller commits.
        """
        ...
