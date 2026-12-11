"""The drafts a chat opened and has not saved."""

from __future__ import annotations

from calm.drafts.draft import DraftStatus
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.infrastructure.models import ContentDraftRecord


async def open_drafts_of(db: AsyncSession, chat_id: str) -> list[str]:
    """The drafts this chat opened that are still open: written, but never saved."""
    rows = await db.scalars(
        select(ContentDraftRecord.draft_id).where(
            ContentDraftRecord.made_in == chat_id,
            ContentDraftRecord.status == DraftStatus.OPEN.value,
        )
    )
    return list(rows)
