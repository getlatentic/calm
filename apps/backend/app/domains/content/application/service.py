"""Generate, read, revise and approve content of every type through one interface."""

from __future__ import annotations

from collections.abc import Mapping

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.service import RevisionRecord
from app.domains.artefacts.core.application.ports import Approval, ContentApprovals
from app.domains.content.application.errors import ContentError
from app.domains.content.application.generation import ContentGenerator
from app.domains.content.application.records import (
    ClassTestQuestions,
    ContentItem,
    ContentRecord,
    ContentRecords,
)
from app.domains.content.application.review import Approver, ClassTestRelease, Revisions
from app.domains.content.domain.types import ContentType, Level

APPROVED = "approved"


class ContentService:
    """One interface over every content type.

    The class test differs in three places: its questions live with grading, its revision
    conversation is keyed by its plan version, and approving it sends it to students.
    """

    def __init__(
        self,
        *,
        records: ContentRecords,
        questions: ClassTestQuestions,
        generators: Mapping[ContentType, ContentGenerator],
        approver: Approver,
        release: ClassTestRelease,
        approvals: ContentApprovals,
        revisions: Revisions,
    ) -> None:
        self._records = records
        self._questions = questions
        self._generators = generators
        self._approver = approver
        self._release = release
        self._approvals = approvals
        self._revisions = revisions

    async def record(self, db: AsyncSession, content_id: str) -> ContentRecord:
        found = await self._records.get(db, content_id)
        if found is None:
            raise ContentError(404, "content_not_found")
        return found

    async def get(self, db: AsyncSession, content_id: str) -> ContentItem:
        record = await self.record(db, content_id)
        if record.type is ContentType.CLASS_TEST:
            content = await self._questions.content(db, record.plan_version_id)
        else:
            content = record.manifest
        return ContentItem(record=record, content=content)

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
        pipeline: str | None,
    ) -> ContentItem:
        if pipeline is not None and type is not ContentType.REVISION_PACK:
            raise ContentError(422, "pipeline_versions_apply_to_the_revision_pack_only")
        content_id = await self._generators[type].generate(
            db, plan_version_id=plan_version_id, level=level, pipeline=pipeline
        )
        return await self.get(db, content_id)

    async def approve(
        self,
        db: AsyncSession,
        *,
        content_id: str,
        expected_version: int | None,
        approved_by: str,
    ) -> ContentItem:
        record = await self.record(db, content_id)
        await self._approver.approve(
            db, content_id=content_id, expected_version=expected_version, approved_by=approved_by
        )
        if record.type is ContentType.CLASS_TEST:
            await self._release.release(
                db, plan_version_id=record.plan_version_id, released_by=approved_by
            )
        return await self.get(db, content_id)

    async def approvals(self, db: AsyncSession, content_id: str) -> list[Approval]:
        await self.record(db, content_id)
        return await self._approvals.list_approvals(db, content_id)

    async def revise(
        self, db: AsyncSession, *, content_id: str, feedback: str, requested_by: str | None
    ) -> RevisionRecord:
        record = await self.record(db, content_id)
        if record.type is ContentType.CLASS_TEST and record.review_status == APPROVED:
            raise ContentError(409, "class_test_already_sent_to_students")
        revision = await self._revisions.revise(
            db,
            stored_type=record.type.stored_as.value,
            subject_id=_subject(record),
            feedback=feedback,
            requested_by=requested_by,
        )
        if record.type is ContentType.CLASS_TEST:
            await self._records.mark_changed(db, content_id)
        return revision

    async def revisions(self, db: AsyncSession, content_id: str) -> list[RevisionRecord]:
        record = await self.record(db, content_id)
        return await self._revisions.history(
            db, stored_type=record.type.stored_as.value, subject_id=_subject(record)
        )


def _subject(record: ContentRecord) -> str:
    """What the revision conversation is keyed by: the class test's by its plan version."""
    return record.plan_version_id if record.type is ContentType.CLASS_TEST else record.content_id
