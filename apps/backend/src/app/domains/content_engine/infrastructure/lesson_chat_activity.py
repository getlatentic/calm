"""What each chat about a lesson has been doing: when it last did something, and which materials."""

from __future__ import annotations

from collections.abc import Collection
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.models.revision import ChatEvent, RevisionThread
from app.domains.artefacts.core.infrastructure.models import ContentVersion


@dataclass(frozen=True)
class ChatActivity:
    #: The last thing said or done in the chat; none for a chat nothing has happened in.
    last_at: datetime | None
    #: The materials the chat made or changed, oldest first.
    materials: tuple[str, ...]


async def chat_activity(db: AsyncSession, chat_ids: Collection[str]) -> dict[str, ChatActivity]:
    """The activity of each chat, in two queries however many chats there are."""
    if not chat_ids:
        return {}
    latest = await db.execute(
        select(RevisionThread.revision_thread_id, func.max(ChatEvent.created_at))
        .join(ChatEvent, ChatEvent.thread_db_id == RevisionThread.id)
        .where(RevisionThread.revision_thread_id.in_(chat_ids))
        .group_by(RevisionThread.revision_thread_id)
    )
    last: dict[str, datetime] = {chat_id: at for chat_id, at in latest.all()}
    made: dict[str, list[str]] = {}
    rows = await db.execute(
        select(ContentVersion.chat_id, ContentVersion.artefact_id)
        .where(ContentVersion.chat_id.in_(chat_ids))
        .order_by(ContentVersion.created_at, ContentVersion.number)
    )
    for chat_id, artefact_id in rows.all():
        found = made.setdefault(chat_id, [])
        if artefact_id not in found:
            found.append(artefact_id)
    return {
        chat_id: ChatActivity(last.get(chat_id), tuple(made.get(chat_id, ())))
        for chat_id in chat_ids
    }
