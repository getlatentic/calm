"""What plan importing reads and writes, as the ports its adapters implement."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.domain.plan_draft import PlanDraft
from app.shared.json_types import JsonObject


class PlanDrafts(Protocol):
    def new_id(self) -> str: ...

    async def add(self, db: AsyncSession, draft: PlanDraft) -> None: ...

    async def get(
        self, db: AsyncSession, draft_id: str, *, for_update: bool
    ) -> PlanDraft | None: ...

    async def save(self, db: AsyncSession, draft: PlanDraft) -> None: ...


@dataclass(frozen=True)
class PlanLesson:
    """The lesson a plan is written for, as a writer needs it."""

    session_id: str
    #: Subject, grade, term, week, topic and subtopic.
    facts: JsonObject
    #: The curriculum objectives a lesson objective maps to, with their IDs.
    curriculum_objectives: list[JsonObject]


class PlanRefusedError(ValueError):
    """The plan cannot be saved yet; ``issues`` says why, by check."""

    def __init__(self, issues: JsonObject) -> None:
        super().__init__(str(issues))
        self.issues = issues


class Planning(Protocol):
    """The lesson-plan side: the lesson, the checks a plan must pass, and saving it."""

    async def lesson(self, db: AsyncSession, session_id: str) -> PlanLesson | None: ...

    async def issues(self, db: AsyncSession, session_id: str, content: JsonObject) -> JsonObject:
        """What stops ``content`` being saved as the lesson's plan; empty when nothing does."""
        ...

    async def save(
        self, db: AsyncSession, session_id: str, content: JsonObject, author: str | None
    ) -> str:
        """Save ``content`` as a new draft plan version. Returns its ID."""
        ...
