"""Generate, read, revise and approve content of every type through one interface."""

from __future__ import annotations

from collections.abc import Mapping

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.service import RevisionRecord
from app.domains.artefacts.core.application.ports import Approval
from app.domains.content.application.errors import ContentError
from app.domains.content.application.generation import ContentGenerator, GenerationChoices
from app.domains.content.application.kinds import ContentKind
from app.domains.content.application.records import ContentItem, ContentRecord, ContentRecords
from app.domains.content.application.review import Revisions
from app.domains.content.domain.types import ContentType, Level
from app.shared.concluded import ConcludedLessonError


class ContentService:
    """One interface over every content type; each type's handler does what differs."""

    def __init__(
        self,
        *,
        records: ContentRecords,
        kinds: Mapping[ContentType, ContentKind],
        generators: Mapping[ContentType, ContentGenerator],
        revisions: Revisions,
    ) -> None:
        self._records = records
        self._kinds = kinds
        self._generators = generators
        self._revisions = revisions

    async def _refuse_if_concluded(self, db: AsyncSession, plan_version_id: str) -> None:
        if await self._records.concluded(db, plan_version_id):
            raise ContentError(409, ConcludedLessonError.detail)

    async def _refuse_a_second_class_pack(
        self, db: AsyncSession, plan_version_id: str, type: ContentType, level: Level
    ) -> None:
        if type is not ContentType.REVISION_NOTE or level is not Level.CLASS:
            return
        if await self._records.class_pack_awaits_its_experiment(db, plan_version_id):
            raise ContentError(409, "class_revision_note_is_made_by_the_lessons_experiment")

    async def record(self, db: AsyncSession, content_id: str) -> ContentRecord:
        found = await self._records.get(db, content_id)
        if found is None:
            raise ContentError(404, "content_not_found")
        return found

    async def get(self, db: AsyncSession, content_id: str) -> ContentItem:
        record = await self.record(db, content_id)
        return ContentItem(record=record, content=await self._kinds[record.type].body(db, record))

    async def find(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str | None = None,
        type: ContentType | None = None,
        level: Level | None = None,
        student_id: str | None = None,
    ) -> list[ContentRecord]:
        return await self._records.find(
            db, plan_version_id=plan_version_id, type=type, level=level, student_id=student_id
        )

    async def generate(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str,
        type: ContentType,
        level: Level,
        choices: GenerationChoices,
    ) -> ContentItem:
        generator = await self._generator_for(
            db, plan_version_id=plan_version_id, type=type, level=level, choices=choices
        )
        content_id = await generator.generate(
            db, plan_version_id=plan_version_id, level=level, choices=choices
        )
        return await self.get(db, content_id)

    async def check_generation(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str,
        type: ContentType,
        level: Level,
        choices: GenerationChoices,
    ) -> None:
        """Refuse now what generation would refuse before its first model call."""
        await self._generator_for(
            db, plan_version_id=plan_version_id, type=type, level=level, choices=choices
        )

    async def _generator_for(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str,
        type: ContentType,
        level: Level,
        choices: GenerationChoices,
    ) -> ContentGenerator:
        if choices.made() and type is not ContentType.REVISION_NOTE:
            raise ContentError(422, "generation_choices_apply_to_the_revision_note_only")
        await self._refuse_if_concluded(db, plan_version_id)
        await self._refuse_a_second_class_pack(db, plan_version_id, type, level)
        generator = self._generators.get(type)
        if generator is None:
            raise ContentError(422, f"{type.value}_is_not_generated_from_a_plan_version")
        generator.check(level, choices)
        return generator

    async def approve(
        self,
        db: AsyncSession,
        *,
        content_id: str,
        expected_version: int | None,
        approved_by: str,
    ) -> ContentItem:
        record = await self.record(db, content_id)
        await self._refuse_if_concluded(db, record.plan_version_id)
        await self._kinds[record.type].approve(
            db, record, expected_version=expected_version, approved_by=approved_by
        )
        return await self.get(db, content_id)

    async def approvals(self, db: AsyncSession, content_id: str) -> list[Approval]:
        record = await self.record(db, content_id)
        return await self._kinds[record.type].approvals(db, record)

    async def revise(
        self, db: AsyncSession, *, content_id: str, feedback: str, requested_by: str | None
    ) -> RevisionRecord:
        record = await self.record(db, content_id)
        await self._refuse_if_concluded(db, record.plan_version_id)
        kind = self._kinds[record.type]
        kind.refuse_revision(record)
        revision = await self._revisions.revise(
            db,
            stored_type=record.type.stored_as.value,
            subject_id=kind.revision_subject(record),
            feedback=feedback,
            requested_by=requested_by,
        )
        await kind.revised(db, record)
        return revision

    async def revisions(self, db: AsyncSession, content_id: str) -> list[RevisionRecord]:
        record = await self.record(db, content_id)
        return await self._revisions.history(
            db,
            stored_type=record.type.stored_as.value,
            subject_id=self._kinds[record.type].revision_subject(record),
        )
