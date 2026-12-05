"""What each chat about a lesson has been doing: when it last did something, and which materials."""

from __future__ import annotations

from collections.abc import Collection
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.models.revision import ChatEvent, RevisionThread
from app.domains.artefacts.core.infrastructure.models import ContentVersion
from app.domains.artefacts.types.lesson_plan.infrastructure.versions import plan_history


@dataclass(frozen=True)
class ChatActivity:
    #: The last thing said or done in the chat; none for a chat nothing has happened in.
    last_at: datetime | None
    #: The materials the chat made or changed, oldest first.
    materials: tuple[str, ...]


async def chat_activity(
    db: AsyncSession, chat_ids: Collection[str], plan_id: str | None = None
) -> dict[str, ChatActivity]:
    """The activity of each chat; the lesson's plan, when given, counts as a material."""
    if not chat_ids:
        return {}
    latest = await db.execute(
        select(RevisionThread.revision_thread_id, func.max(ChatEvent.created_at))
        .join(ChatEvent, ChatEvent.thread_db_id == RevisionThread.id)
        .where(RevisionThread.revision_thread_id.in_(chat_ids))
        .group_by(RevisionThread.revision_thread_id)
    )
    last: dict[str, datetime] = {chat_id: at for chat_id, at in latest.all()}
    made: dict[str, list[tuple[datetime, str]]] = {}
    rows = await db.execute(
        select(ContentVersion.chat_id, ContentVersion.artefact_id, ContentVersion.created_at)
        .where(ContentVersion.chat_id.in_(chat_ids))
        .order_by(ContentVersion.created_at, ContentVersion.number)
    )
    for chat_id, artefact_id, at in rows.all():
        made.setdefault(chat_id, []).append((at, artefact_id))
    for chat_id, at in await _plan_versions_made(db, chat_ids, plan_id):
        made.setdefault(chat_id, []).append((at, plan_id or ""))
    return {
        chat_id: ChatActivity(last.get(chat_id), _oldest_first(made.get(chat_id, [])))
        for chat_id in chat_ids
    }


async def _plan_versions_made(
    db: AsyncSession, chat_ids: Collection[str], plan_id: str | None
) -> list[tuple[str, datetime]]:
    """The chats of ``chat_ids`` that made a version of the plan, with when."""
    history = await plan_history(db, plan_id) if plan_id else None
    if history is None:
        return []
    return [
        (v.chat_id, v.created_at)
        for v in history.versions
        if v.chat_id is not None and v.chat_id in chat_ids and v.created_at is not None
    ]


def _oldest_first(made: list[tuple[datetime, str]]) -> tuple[str, ...]:
    """Each material once, in the order it was first made."""
    found: list[str] = []
    for _, artefact_id in sorted(made, key=lambda item: item[0]):
        if artefact_id not in found:
            found.append(artefact_id)
    return tuple(found)
