"""A teacher's recent chats across their lessons: theirs only, named ones, newest activity first."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.models.revision import ChatEvent, RevisionThread
from app.domains.content_engine.infrastructure.lesson_chat import LESSON_CHAT
from app.domains.content_engine.infrastructure.recent_chats import recent_lesson_chats
from app.domains.teaching.models.syllabus import LessonPeriod
from tests.lesson_support import lesson_taught_by

pytestmark = pytest.mark.asyncio

TEACHER, OTHER = uuid.UUID(int=11), uuid.UUID(int=12)
START = datetime(2026, 12, 1, 9, 0)


def _period(rows: list[object]) -> LessonPeriod:
    return next(row for row in rows if isinstance(row, LessonPeriod))


def _thread(period: LessonPeriod, slot: int, title: str | None) -> RevisionThread:
    return RevisionThread(
        id=uuid.uuid4(),
        revision_thread_id=f"RVT-{uuid.uuid4().hex}",
        artefact_type=LESSON_CHAT,
        subject_id=period.id.hex,
        slot=slot,
        title=title,
        created_at=START,
    )


def _spoke(thread: RevisionThread, at: datetime) -> ChatEvent:
    return ChatEvent(thread_db_id=thread.id, kind="user_message", data={}, created_at=at)


async def test_lists_the_teachers_named_chats_by_latest_activity(db: AsyncSession) -> None:
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    mine, theirs = lesson_taught_by("PLAN-MINE", TEACHER), lesson_taught_by("PLAN-THEIRS", OTHER)
    db.add_all([*mine, *theirs])
    period = _period(mine)
    period_id = period.id
    older, newer = _thread(period, 1, "Older chat"), _thread(period, 2, "Newer chat")
    unnamed, foreign = _thread(period, 3, None), _thread(_period(theirs), 1, "Not mine")
    db.add_all([older, newer, unnamed, foreign])
    await db.flush()
    db.add_all(
        [
            _spoke(older, START + timedelta(hours=5)),
            _spoke(newer, START + timedelta(hours=1)),
            _spoke(newer, START + timedelta(hours=9)),
            _spoke(foreign, START + timedelta(hours=20)),
        ]
    )
    await db.flush()
    db.expire_all()

    chats = await recent_lesson_chats(db, TEACHER, 10)

    assert [chat.title for chat in chats] == ["Newer chat", "Older chat"]
    assert chats[0].last_at == START + timedelta(hours=9)
    assert (chats[0].lesson_id, chats[0].week_number) == (period_id, 1)
    assert [chat.title for chat in await recent_lesson_chats(db, TEACHER, 1)] == ["Newer chat"]


async def test_a_teacher_with_no_lessons_has_no_chats(db: AsyncSession) -> None:
    assert await recent_lesson_chats(db, uuid.uuid4(), 5) == []
