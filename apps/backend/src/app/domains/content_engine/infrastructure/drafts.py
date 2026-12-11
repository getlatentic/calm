"""Drafts in the ``content_drafts`` table."""

from __future__ import annotations

from calm.drafts.draft import Draft, DraftStatus
from calm.drafts.lesson import LessonUnit
from calm.specification.parts import Unit
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.infrastructure.models import ContentDraftRecord
from app.shared.ids import PublicIdPrefix, new_public_id


def _draft(row: ContentDraftRecord) -> Draft:
    return Draft(
        draft_id=row.draft_id,
        type=row.type,
        kind=row.kind,
        spec_revision=row.spec_revision,
        plan_version_id=row.plan_version_id,
        session_id=row.session_id,
        unit=Unit(row.unit),
        units=tuple(
            LessonUnit(unit["unit_id"], unit["label"], Unit(unit["unit"])) for unit in row.units
        ),
        source=row.source,
        parts=dict(row.parts),
        item_ids=dict(row.item_ids or {}),
        status=DraftStatus(row.status),
        saved_as=row.saved_as,
        created_by=row.created_by,
        author=row.author,
        student_id=row.student_id,
        based_on=row.based_on,
        made_in=row.made_in,
    )


class SqlAlchemyDrafts:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    def new_id(self) -> str:
        return new_public_id(PublicIdPrefix.CONTENT_DRAFT)

    async def add(self, draft: Draft) -> None:
        self._db.add(
            ContentDraftRecord(
                draft_id=draft.draft_id,
                type=draft.type,
                kind=draft.kind,
                spec_revision=draft.spec_revision,
                plan_version_id=draft.plan_version_id,
                session_id=draft.session_id,
                source=draft.source,
                unit=draft.unit.value,
                units=[
                    {"unit_id": u.unit_id, "label": u.label, "unit": u.unit.value}
                    for u in draft.units
                ],
                parts=draft.parts,
                item_ids=draft.item_ids,
                status=draft.status.value,
                saved_as=draft.saved_as,
                created_by=draft.created_by,
                author=draft.author,
                student_id=draft.student_id,
                based_on=draft.based_on,
                made_in=draft.made_in,
            )
        )
        await self._db.flush()

    async def get(self, draft_id: str, *, for_update: bool) -> Draft | None:
        query = select(ContentDraftRecord).where(ContentDraftRecord.draft_id == draft_id)
        if for_update:
            query = query.with_for_update().execution_options(populate_existing=True)
        row = await self._db.scalar(query)
        return _draft(row) if row is not None else None

    async def latest_open(self, type_: str, session_id: str) -> Draft | None:
        """The newest draft of this type still being written for the lesson, if any."""
        row = await self._db.scalar(
            select(ContentDraftRecord)
            .where(
                ContentDraftRecord.type == type_,
                ContentDraftRecord.session_id == session_id,
                ContentDraftRecord.status == DraftStatus.OPEN.value,
            )
            .order_by(ContentDraftRecord.created_at.desc())
            .limit(1)
        )
        return _draft(row) if row is not None else None

    async def save(self, draft: Draft) -> None:
        row = await self._db.scalar(
            select(ContentDraftRecord).where(ContentDraftRecord.draft_id == draft.draft_id)
        )
        if row is None:
            raise LookupError(f"content_draft_not_found:{draft.draft_id}")
        row.parts = dict(draft.parts)
        row.item_ids = dict(draft.item_ids)
        row.status = draft.status.value
        row.saved_as = draft.saved_as
        await self._db.flush()

    async def commit(self) -> None:
        await self._db.commit()

    async def rollback(self) -> None:
        await self._db.rollback()
