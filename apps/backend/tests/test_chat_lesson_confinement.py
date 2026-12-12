"""A lesson chat's writer reaches its own lesson only; a chat queues few comments."""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import pytest
from calm.json_types import JsonObject
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.service import RevisionRecord
from app.domains.artefact_revision.application.waiting_messages import WaitingMessages
from app.domains.content.application.errors import ContentError
from app.domains.content_engine.application.comments import (
    MOST_WAITING,
    Comment,
    CommentDesk,
)
from app.domains.content_engine.mcp.caller import (
    APP,
    Caller,
    PermissionRefusedError,
    permit,
    permit_planning,
)
from tests.content_engine_support import PLAN, one_at_a_time, seed_lesson
from tests.lesson_chat_support import LESSON, seed_period

pytestmark = pytest.mark.asyncio


def _writer(lesson: str | None) -> Caller:
    return Caller(by=APP, actor=None, lesson_id=lesson)


async def test_the_writer_of_a_lesson_chat_reaches_that_lessons_plan_versions(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)

    await permit(db, _writer(LESSON), "read", plan_version_id=PLAN)
    await permit(db, _writer(str(uuid.UUID(LESSON))), "read", plan_version_id=PLAN)


async def test_the_writer_of_a_lesson_chat_is_refused_another_lessons_plan_version(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)

    with pytest.raises(PermissionRefusedError):
        await permit(db, _writer(uuid.uuid4().hex), "read", plan_version_id=PLAN)


async def test_a_writer_with_no_lesson_is_not_confined(db: AsyncSession) -> None:
    await seed_lesson(db)
    await seed_period(db)

    await permit(db, _writer(None), "read", plan_version_id=PLAN)


async def test_the_writer_of_a_lesson_chat_plans_only_its_own_lesson(db: AsyncSession) -> None:
    await permit_planning(db, _writer(LESSON), str(uuid.UUID(LESSON)))

    with pytest.raises(PermissionRefusedError):
        await permit_planning(db, _writer(LESSON), uuid.uuid4().hex)


class _Stuck:
    """A content service whose revision never ends, so the comments behind it wait."""

    async def revise(  # noqa: PLR0913
        self,
        db: AsyncSession,
        *,
        content_id: str,
        feedback: str,
        requested_by: str | None,
        highlight: JsonObject | None = None,
        chat_id: str | None = None,
        base_version: int | None = None,
    ) -> RevisionRecord:
        await asyncio.Event().wait()
        raise AssertionError("never answered")


async def test_a_chat_takes_no_more_comments_than_it_may_have_waiting(db: AsyncSession) -> None:
    @asynccontextmanager
    async def same_session() -> AsyncIterator[AsyncSession]:
        yield db

    desk = CommentDesk(_Stuck, lambda: one_at_a_time(db), WaitingMessages("content", same_session))
    comment = Comment("more", None, None)

    try:
        await desk.take("C-1", comment, "chat-1")
        await asyncio.sleep(0)
        for _ in range(MOST_WAITING):
            await desk.take("C-1", comment, "chat-1")
        with pytest.raises(ContentError) as refused:
            await desk.take("C-1", comment, "chat-1")
        await desk.take("C-1", comment, "chat-2")
    finally:
        await desk.close()

    assert refused.value.status_code == 429
