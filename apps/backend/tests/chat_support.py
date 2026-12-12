"""A chat feed over a test's own database session, so its threads are the ones the test made."""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.chat_feed import ChatFeed, Sessions
from tests.content_engine_support import one_at_a_time


def feed_over(db: AsyncSession) -> ChatFeed:
    return ChatFeed(lambda: one_at_a_time(db))


def feed_on(sessions: Sessions) -> ChatFeed:
    return ChatFeed(sessions)
