"""Draft a lesson note for a plan version and keep it pending until the teacher approves it."""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.application.specifications import MaterialSpecifications
from app.domains.artefacts.core.domain.specification import (
    MaterialSpecification,
    specification_ref,
)
from app.domains.artefacts.core.domain.types import ArtefactType
from app.domains.artefacts.lesson_note_draft.application.draft import DraftLessonNote
from app.domains.artefacts.lesson_note_draft.application.store import (
    LessonNoteDrafts,
    StoredDraft,
)
from app.domains.artefacts.specifications.seed import seed_specification


@dataclass
class LessonNoteDraftError(Exception):
    status_code: int
    detail: str


class LessonNoteDraftService:
    """Create and read lesson-note drafts. Approval is the core artefact gate's."""

    def __init__(
        self,
        drafts: LessonNoteDrafts,
        drafter: DraftLessonNote,
        specifications: MaterialSpecifications | None = None,
    ) -> None:
        self._drafts = drafts
        self._drafter = drafter
        self._specifications = specifications

    async def _specification(self, db: AsyncSession) -> MaterialSpecification:
        """The draft's current stored specification; the seed when none is wired."""
        if self._specifications is None:
            return seed_specification(ArtefactType.LESSON_NOTE_DRAFT)
        return await self._specifications.current(db, ArtefactType.LESSON_NOTE_DRAFT)

    async def create(self, *, db: AsyncSession, plan_version_id: str) -> StoredDraft:
        """Draft a note from the plan and store it pending. The model runs with no write open."""
        plan = await self._drafts.plan(db, plan_version_id)
        if plan is None:
            raise LessonNoteDraftError(404, "plan_version_not_found")
        specification = await self._specification(db)
        try:
            draft = await self._drafter.draft(
                plan=plan, plan_version_id=plan_version_id, specification=specification
            )
        except ValueError as error:
            raise LessonNoteDraftError(422, str(error)) from error
        stored = await self._drafts.add(db, draft, specification_ref(specification))
        await db.commit()
        return stored

    async def latest(self, *, db: AsyncSession, plan_version_id: str) -> StoredDraft | None:
        return await self._drafts.latest(db, plan_version_id)

    async def get(self, *, db: AsyncSession, artefact_id: str) -> StoredDraft:
        draft = await self._drafts.get(db, artefact_id)
        if draft is None:
            raise LessonNoteDraftError(404, "lesson_note_draft_not_found")
        return draft
