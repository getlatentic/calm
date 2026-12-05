import uuid
from datetime import datetime

from app.domains.teaching.domain.class_chats import ChatActivity, LessonChat, recent_chats

A = uuid.UUID(int=1)
B = uuid.UUID(int=2)
C = uuid.UUID(int=3)


def _at(hour: int) -> datetime:
    return datetime(2026, 11, 21, hour)


def test_one_chat_per_lesson_the_latest_first_naming_what_it_was_about_newest_first() -> None:
    activity = [
        ChatActivity(A, "lesson_plan", _at(9)),
        ChatActivity(B, "lesson_plan", _at(10)),
        ChatActivity(A, "slide_deck", _at(11)),
        ChatActivity(A, "lesson_plan", _at(8)),
    ]
    assert recent_chats(activity, limit=10) == [
        LessonChat(A, ("slide_deck", "lesson_plan"), _at(11)),
        LessonChat(B, ("lesson_plan",), _at(10)),
    ]


def test_cut_to_the_limit_and_empty_without_activity() -> None:
    activity = [
        ChatActivity(lesson, "lesson_plan", _at(h)) for h, lesson in ((9, A), (10, B), (11, C))
    ]
    assert [chat.lesson for chat in recent_chats(activity, limit=2)] == [C, B]
    assert recent_chats([], limit=5) == []
