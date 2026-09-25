"""Plan drafts in the ``plan_drafts`` table."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.domain.plan_draft import PlanDraft, PlanDraftStatus
from app.domains.content_engine.infrastructure.models import PlanDraftRecord
from app.shared.ids import PublicIdPrefix, new_public_id


def _draft(row: PlanDraftRecord) -> PlanDraft:
    return PlanDraft(
        draft_id=row.draft_id,
        session_id=row.session_id,
        source=row.source,
        document=dict(row.document),
        status=PlanDraftStatus(row.status),
        plan_version_id=row.plan_version_id,
        created_by=row.created_by,
        author=row.author,
    )


class SqlAlchemyPlanDrafts:
    def new_id(self) -> str:
        return new_public_id(PublicIdPrefix.PLAN_DRAFT)

    async def add(self, db: AsyncSession, draft: PlanDraft) -> None:
        db.add(
            PlanDraftRecord(
                draft_id=draft.draft_id,
                session_id=draft.session_id,
                source=draft.source,
                document=draft.document,
                status=draft.status.value,
                plan_version_id=draft.plan_version_id,
                created_by=draft.created_by,
                author=draft.author,
            )
        )
        await db.flush()

    async def get(self, db: AsyncSession, draft_id: str, *, for_update: bool) -> PlanDraft | None:
        query = select(PlanDraftRecord).where(PlanDraftRecord.draft_id == draft_id)
        if for_update:
            query = query.with_for_update().execution_options(populate_existing=True)
        row = await db.scalar(query)
        return _draft(row) if row is not None else None

    async def save(self, db: AsyncSession, draft: PlanDraft) -> None:
        row = await db.scalar(
            select(PlanDraftRecord).where(PlanDraftRecord.draft_id == draft.draft_id)
        )
        if row is None:
            raise LookupError(f"plan_draft_not_found:{draft.draft_id}")
        row.document = dict(draft.document)
        row.status = draft.status.value
        row.plan_version_id = draft.plan_version_id
        await db.flush()
