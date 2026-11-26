"""The lessons a guest may study."""

from __future__ import annotations

from typing import Protocol

from app.domains.self_study.application.types import Topic


class OfferedLessons(Protocol):
    async def offered_lessons(self) -> list[Topic]: ...


class ListTopics:
    def __init__(self, lessons: OfferedLessons) -> None:
        self._lessons = lessons

    async def __call__(self) -> list[Topic]:
        return await self._lessons.offered_lessons()
