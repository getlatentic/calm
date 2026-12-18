"""A teacher's most recent lesson chats, across every lesson they teach."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.models.revision import ChatEvent, RevisionThread
from app.domains.content_engine.infrastructure.lesson_chat import LESSON_CHAT
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork
from app.domains.teaching.models.workspace import TeacherWorkspace
from app.shared.teaching_access import still_teaches


@dataclass(frozen=True)
class RecentChat:
    chat_id: str
    #: The lesson as its chats name it: the 32 hex digits of its id.
    lesson_key: str
    lesson_id: uuid.UUID
    lesson_title: str | None
    week_number: int
    period_number: int
    title: str
    last_at: datetime


@dataclass(frozen=True)
class _Period:
    id: uuid.UUID
    title: str | None
    week_number: int
    period_number: int


async def _periods_taught(db: AsyncSession, teacher_id: uuid.UUID) -> dict[str, _Period]:
    rows = await db.execute(
        select(
            LessonPeriod.id,
            LessonPeriod.title,
            SchemeOfWork.week_number,
            LessonPeriod.period_number,
        )
        .join(SchemeOfWork, LessonPeriod.scheme_of_work_id == SchemeOfWork.id)
        .join(
            TeacherWorkspace,
            TeacherWorkspace.term_class_subject_id == SchemeOfWork.term_class_subject_id,
        )
        .where(TeacherWorkspace.teacher_id == teacher_id, still_teaches())
    )
    return {row.id.hex: _Period(*row) for row in rows.all()}


async def recent_lesson_chats(
    db: AsyncSession, teacher_id: uuid.UUID, limit: int
) -> list[RecentChat]:
    """The teacher's named chats, most recently active first; a chat nobody spoke in is left out."""
    periods = await _periods_taught(db, teacher_id)
    if not periods:
        return []
    last_at = func.coalesce(func.max(ChatEvent.created_at), RevisionThread.created_at)
    rows = await db.execute(
        select(RevisionThread, last_at)
        .outerjoin(ChatEvent, ChatEvent.thread_db_id == RevisionThread.id)
        .where(
            RevisionThread.artefact_type == LESSON_CHAT,
            RevisionThread.subject_id.in_(periods),
            RevisionThread.title.is_not(None),
        )
        .group_by(RevisionThread.id)
        .order_by(last_at.desc())
        .limit(limit)
    )
    return [_recent(thread, last, periods[thread.subject_id]) for thread, last in rows.all()]


def _recent(thread: RevisionThread, last_at: datetime, period: _Period) -> RecentChat:
    return RecentChat(
        chat_id=thread.revision_thread_id,
        lesson_key=thread.subject_id,
        lesson_id=period.id,
        lesson_title=period.title,
        week_number=period.week_number,
        period_number=period.period_number,
        title=thread.title or "",
        last_at=last_at,
    )
