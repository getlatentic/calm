"""A lesson with a plan, and the executor of its chats over a test's own session."""

from __future__ import annotations

import uuid

from calm.engine.live import LiveConversations
from calm.json_types import JsonObject
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.chat_feed import ChatFeed, Sessions
from app.domains.artefact_revision.application.service import ArtefactRevisionService, ChatRecord
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import LessonPlan
from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.content_engine.infrastructure.lesson_chat import (
    LESSON_CHAT,
    LessonAgent,
    LessonChatExecutor,
)
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork
from tests.content_engine_support import one_at_a_time, server_on

PLAN_ID = "P-ENGINE-1"
#: A lesson as its chats name it: the 32 hex digits of its id.
LESSON = uuid.uuid4().hex


async def seed_period(db: AsyncSession) -> None:
    """The lesson period that the lesson's plan belongs to."""
    week = SchemeOfWork(term_class_subject_id=uuid.uuid4(), week_number=3, title="Fractions")
    db.add(week)
    await db.flush()
    period = uuid.UUID(LESSON)
    db.add(LessonPeriod(id=period, scheme_of_work_id=week.id, period_number=2))
    db.add(
        LessonPlan(
            plan_id=PLAN_ID,
            lesson_period_id=period,
            title="Adding fractions",
            subject="Mathematics",
            track="General",
            grade="JSS1",
        )
    )
    await db.flush()


def lesson_executor(
    db: AsyncSession, agent: LessonAgent, feed: ChatFeed, live: LiveConversations
) -> LessonChatExecutor:
    return lesson_executor_on(lambda: one_at_a_time(db), agent, feed, live)


def lesson_executor_on(
    sessions: Sessions, agent: LessonAgent, feed: ChatFeed, live: LiveConversations
) -> LessonChatExecutor:
    """The executor, each server call and read of its own in a session from ``sessions``."""
    return LessonChatExecutor(
        lambda: agent,
        lambda: server_on(sessions),
        SqlAlchemyContentRecords(),
        live,
        feed,
        sessions,
    )


async def start_chat(db: AsyncSession, executor: LessonChatExecutor) -> ChatRecord:
    return await ArtefactRevisionService((executor,)).create_chat(
        db=db, artefact_type=LESSON_CHAT, subject_id=LESSON, created_by="T", title=None
    )


async def say_in(
    executor: LessonChatExecutor,
    db: AsyncSession,
    chat: ChatRecord,
    text: str,
    highlight: JsonObject | None = None,
) -> None:
    await executor.revise(
        db=db,
        subject_id=LESSON,
        thread_id=chat.chat_id,
        instruction=text,
        highlight=highlight,
        conversation_summary="",
    )
