"""Draft a lesson note for a plan version and keep it pending until the teacher approves it."""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_note_draft.application.draft import DraftLessonNote
from app.domains.artefacts.types.lesson_note_draft.application.store import (
    LessonNoteDrafts,
    StoredDraft,
)


@dataclass
class LessonNoteDraftError(Exception):
    status_code: int
    detail: str


class LessonNoteDraftService:
    """Create and read lesson-note drafts. Approval is the core artefact gate's."""

    def __init__(self, drafts: LessonNoteDrafts, drafter: DraftLessonNote) -> None:
        self._drafts = drafts
        self._drafter = drafter

    async def create(self, *, db: AsyncSession, plan_version_id: str) -> StoredDraft:
        """Draft a note from the plan and store it pending. The model runs with no write open."""
        plan = await self._drafts.plan(db, plan_version_id)
        if plan is None:
            raise LessonNoteDraftError(404, "plan_version_not_found")
        try:
            draft = await self._drafter.draft(plan=plan, plan_version_id=plan_version_id)
        except ValueError as error:
            raise LessonNoteDraftError(422, str(error)) from error
        stored = await self._drafts.add(db, draft)
        await db.commit()
        return stored

    async def latest(self, *, db: AsyncSession, plan_version_id: str) -> StoredDraft | None:
        return await self._drafts.latest(db, plan_version_id)

    async def get(self, *, db: AsyncSession, artefact_id: str) -> StoredDraft:
        draft = await self._drafts.get(db, artefact_id)
        if draft is None:
            raise LessonNoteDraftError(404, "lesson_note_draft_not_found")
        return draft
