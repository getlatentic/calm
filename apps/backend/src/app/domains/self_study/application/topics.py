"""The lessons a guest may study, each with the quick check it would ask."""

from __future__ import annotations

from dataclasses import dataclass, replace
from typing import Protocol

from app.domains.self_study.application.types import OfferedLesson, Topic
from app.domains.self_study.domain.rules import (
    MIN_QUICK_CHECK,
    CheckItem,
    CheckKind,
    draw_quick_check,
)


class OfferedLessons(Protocol):
    async def offered_lessons(self) -> list[OfferedLesson]: ...


@dataclass(frozen=True)
class QuickCheck:
    kind: CheckKind
    item_ids: list[str]


def quick_check(lesson: OfferedLesson) -> QuickCheck:
    """The lesson's class test if long enough; else its open classwork, which the learner marks."""
    choice = draw_quick_check(
        [CheckItem(item.item_id, item.objective_id, item.objective_order) for item in lesson.items]
    )
    if len(choice) >= MIN_QUICK_CHECK:
        return QuickCheck(CheckKind.CHOICE, choice)
    open_ = draw_quick_check(
        [
            CheckItem(question.item_id, question.objective_id, question.objective_order)
            for question in lesson.open_questions
        ]
    )
    return QuickCheck(CheckKind.SELF_MARKED, open_)


def offered(lesson: OfferedLesson) -> bool:
    return len(quick_check(lesson).item_ids) >= MIN_QUICK_CHECK


class ListTopics:
    def __init__(self, lessons: OfferedLessons) -> None:
        self._lessons = lessons

    async def __call__(self) -> list[Topic]:
        return [
            replace(lesson.topic, quick_check_length=len(quick_check(lesson).item_ids))
            for lesson in await self._lessons.offered_lessons()
            if offered(lesson)
        ]
