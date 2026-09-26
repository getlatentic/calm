"""The lesson-plan side a plan draft is saved through, as the port its adapter implements."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.json_types import JsonObject


@dataclass(frozen=True)
class PlanLesson:
    """A lesson period, as a writer of its plan needs it."""

    session_id: str
    #: Subject, grade, term, week, topic, subtopic and the lesson's length in minutes.
    facts: JsonObject
    #: The curriculum objectives a lesson objective maps to, with their IDs.
    curriculum_objectives: list[JsonObject]


class PlanRefusedError(ValueError):
    """The plan cannot be saved yet; ``issues`` says why, by check."""

    def __init__(self, issues: JsonObject) -> None:
        super().__init__(str(issues))
        self.issues = issues


class Planning(Protocol):
    """The lesson, the checks a plan must pass, and saving it as the teacher's plan."""

    async def lesson(self, db: AsyncSession, session_id: str) -> PlanLesson | None: ...

    async def issues(self, db: AsyncSession, session_id: str, content: JsonObject) -> JsonObject:
        """What stops ``content`` being saved as the lesson's plan; empty when nothing does."""
        ...

    async def save(
        self, db: AsyncSession, session_id: str, content: JsonObject, author: str | None
    ) -> str:
        """Save ``content`` as a new draft plan version. Returns its ID."""
        ...
