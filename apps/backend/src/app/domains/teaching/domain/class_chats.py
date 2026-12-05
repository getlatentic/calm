"""A class's chats with the agent, one per lesson, the latest first."""

from __future__ import annotations

import uuid
from collections.abc import Iterable
from dataclasses import dataclass
from datetime import datetime


@dataclass(frozen=True)
class ChatActivity:
    """Something said or asked for in a lesson's chat: a draft asked for, or a chat message."""

    lesson: uuid.UUID
    about: str
    """The kind of content it was about, such as ``lesson_plan``."""
    at: datetime


@dataclass(frozen=True)
class LessonChat:
    lesson: uuid.UUID
    about: tuple[str, ...]
    """What the chat was about, the most recent first, each once."""
    last_at: datetime


def recent_chats(activity: Iterable[ChatActivity], limit: int) -> list[LessonChat]:
    """Each lesson's chat, the one with the latest activity first, cut to ``limit``."""
    by_lesson: dict[uuid.UUID, list[ChatActivity]] = {}
    for each in activity:
        by_lesson.setdefault(each.lesson, []).append(each)
    chats = [_chat(lesson, found) for lesson, found in by_lesson.items()]
    chats.sort(key=lambda chat: chat.last_at, reverse=True)
    return chats[:limit]


def _chat(lesson: uuid.UUID, found: list[ChatActivity]) -> LessonChat:
    newest_first = sorted(found, key=lambda each: each.at, reverse=True)
    about = tuple(dict.fromkeys(each.about for each in newest_first))
    return LessonChat(lesson=lesson, about=about, last_at=newest_first[0].at)
