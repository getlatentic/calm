"""The chats the teacher had with the agent in a class, for the sidebar."""

from __future__ import annotations

import uuid
from collections.abc import Collection
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from app.domains.teaching.domain.class_chats import ChatActivity, recent_chats


@dataclass(frozen=True)
class LessonName:
    title: str
    week: int


@dataclass(frozen=True)
class ClassChat:
    lesson: uuid.UUID
    title: str
    week: int
    about: tuple[str, ...]
    last_at: datetime


class ClassChatStore(Protocol):
    async def lessons(self, workspace_id: uuid.UUID) -> dict[uuid.UUID, LessonName]:
        """The lessons of the workspace's scheme of work."""
        ...

    async def activity(self, lessons: Collection[uuid.UUID]) -> list[ChatActivity]:
        """The drafts asked for and the chat messages in those lessons."""
        ...


async def class_chats(
    store: ClassChatStore, workspace_id: uuid.UUID, limit: int
) -> list[ClassChat]:
    """The class's lessons with a chat, the latest first."""
    lessons = await store.lessons(workspace_id)
    if not lessons:
        return []
    chats = recent_chats(await store.activity(lessons.keys()), limit)
    return [
        ClassChat(
            chat.lesson,
            lessons[chat.lesson].title,
            lessons[chat.lesson].week,
            chat.about,
            chat.last_at,
        )
        for chat in chats
    ]
