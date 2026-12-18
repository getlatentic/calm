"""The chats a teacher has had lately, across their lessons, for the chat Home."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.content.infrastructure.wiring import LESSON_DESK
from app.domains.content_engine.infrastructure.recent_chats import RecentChat, recent_lesson_chats
from app.shared.auth import Actor
from app.shared.authz import requires
from app.shared.schema_base import UtcDatetime

router = APIRouter(prefix="/lessons", tags=["lesson-chats"])

MOST_RECENT = 30


class RecentChatResponse(BaseModel):
    chat_id: str
    lesson_id: uuid.UUID
    #: The lesson's own title; none when it has not been named.
    lesson_title: str | None
    week_number: int
    period_number: int
    title: str
    last_at: UtcDatetime
    working: bool

    @classmethod
    def of(cls, chat: RecentChat) -> RecentChatResponse:
        return cls(
            chat_id=chat.chat_id,
            lesson_id=chat.lesson_id,
            lesson_title=chat.lesson_title,
            week_number=chat.week_number,
            period_number=chat.period_number,
            title=chat.title,
            last_at=chat.last_at,
            working=bool(LESSON_DESK.standing(chat.lesson_key, chat.chat_id).get("working")),
        )


@router.get("/chats/recent", response_model=list[RecentChatResponse])
async def recent_chats(
    limit: int = Query(8, ge=1, le=MOST_RECENT),
    actor: Actor = Depends(requires(obj="content:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> list[RecentChatResponse]:
    """The caller's most recently active chats across the lessons they teach, newest first."""
    if actor.teacher_id is None:
        return []
    chats = await recent_lesson_chats(db, actor.teacher_id, limit)
    return [RecentChatResponse.of(chat) for chat in chats]
