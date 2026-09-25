"""A lesson held in memory, and the plan-import server over it.

The lesson-plan checks are the real ones; only the lesson's lookup and the plan's saving are
held in memory, so a test needs no curriculum rows.
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from mcp.server import MCPServer
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.application.manual_check import check_manual_plan
from app.domains.artefacts.types.lesson_plan.application.payload_builder import (
    SessionContextPayloadBuilder,
)
from app.domains.artefacts.types.lesson_plan.domain.types import SessionContext
from app.domains.artefacts.types.lesson_plan.drafting.validation.validator_service import (
    SessionPlanValidatorService,
)
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.wiring import build_content_service
from app.domains.content_engine.application.plan_import_ports import PlanLesson, PlanRefusedError
from app.domains.content_engine.application.plan_importing import PlanImportService
from app.domains.content_engine.infrastructure.plan_drafts import SqlAlchemyPlanDrafts
from app.domains.content_engine.infrastructure.wiring import build_drafting_service
from app.domains.content_engine.mcp.server import build_content_mcp
from app.shared.json_types import JsonObject

LESSON = "00000000-0000-0000-0000-000000000901"
DOCUMENT = """Lesson: Adding fractions (JSS1, week 8)
Objective: pupils add fractions that share a denominator.
Starter (5 min): ask what 1/4 means.
Main (20 min): keep the denominator, add the numerators.
Model 1/4 + 2/4 = 3/4. Pupils try 2/5 + 1/5.
Check (10 min): 3/8 + 2/8.
"""
PLAN: JsonObject = json.loads(
    (Path(__file__).parent / "fixtures" / "plan_import" / "fraction_plan.json").read_text()
)
CONTEXT = SessionContext(
    session_id=LESSON,
    subject="Mathematics",
    track="General",
    grade="JSS1",
    term="First Term",
    week=8,
    day_index=1,
    topic="Fractions",
    subtopic="Addition of fractions",
    duration_minutes=40,
    session_objectives=[],
    general_objectives=[],
    reference_materials=[],
    performance_objectives=["add fractions with a common denominator"],
)


class InMemoryPlanning:
    """The lesson in memory, the real checks, and the saved plans kept for the test."""

    def __init__(self) -> None:
        self.saved: list[tuple[str, JsonObject, str | None]] = []

    async def lesson(self, db: AsyncSession, session_id: str) -> PlanLesson | None:
        if session_id != LESSON:
            return None
        curriculum = SessionContextPayloadBuilder().build(CONTEXT).curriculum_scope
        return PlanLesson(
            LESSON, {"subject": "Mathematics"}, list(curriculum.curriculum_objectives)
        )

    async def issues(self, db: AsyncSession, session_id: str, content: JsonObject) -> JsonObject:
        return check_manual_plan(CONTEXT, content, SessionPlanValidatorService()).issues

    async def save(
        self, db: AsyncSession, session_id: str, content: JsonObject, author: str | None
    ) -> str:
        issues = await self.issues(db, session_id, content)
        if issues:
            raise PlanRefusedError(issues)
        self.saved.append((session_id, content, author))
        return f"LPV-IMPORTED-{len(self.saved)}"


def plan_server(db: AsyncSession, planning: InMemoryPlanning) -> MCPServer:
    @asynccontextmanager
    async def same_session() -> AsyncIterator[AsyncSession]:
        yield db

    return build_content_mcp(
        drafting=build_drafting_service,
        content=build_content_service,
        catalogue=build_content_catalogue,
        importing=lambda: PlanImportService(drafts=SqlAlchemyPlanDrafts(), planning=planning),
        sessions=same_session,
    )
