"""A lesson held in memory, and the content server that drafts its plan.

The lesson-plan checks and the draft tools are the real ones; only the lesson's lookup and the
plan's saving are held in memory, so a test needs no curriculum rows.
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

from calm.engine.drafting.content_destination import ContentDestination
from calm.engine.drafting.draft_tools import DraftTools
from calm.engine.drafting.drawings import TexDrawings
from calm.engine.drafting.lesson_context import LessonContext
from calm.engine.drafting.plan_destination import PlanDestination
from calm.engine.drafting.plan_review import PLAN_CHECK_TOOL, PlanReview
from calm.engine.drafting.planning import (
    PlanLesson,
    PlanRecord,
    PlanRefusedError,
)
from calm.engine.drafting.plugin_tools import plugin_tool_check
from calm.engine.drafting.save_tools import SaveTools
from calm.engine.drafting.service import DraftingService
from calm.engine.drafting.tool_destination import ToolDestination
from calm.engine.tool_calls import tool_caller
from calm.json_types import JsonObject
from calm.lesson_plan.plan_sections import split_plan
from calm.plugins.content_types import BuiltIn
from calm.versions import MaterialVersion, VersionHistory
from mcp.server import MCPServer
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.application.manual_check import check_manual_plan
from app.domains.artefacts.types.lesson_plan.application.payload_builder import (
    SessionContextPayloadBuilder,
)
from app.domains.artefacts.types.lesson_plan.domain.types import SessionContext
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.wiring import build_content_files, build_content_service
from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent
from app.domains.content_engine.infrastructure.content_types import CatalogueTypes
from app.domains.content_engine.infrastructure.drafts import SqlAlchemyDrafts
from app.domains.content_engine.infrastructure.lessons import SqlAlchemyLessons
from app.domains.content_engine.mcp.caller import as_the_app
from app.domains.content_engine.mcp.draft_tools import DraftToolSet
from app.domains.content_engine.mcp.save_tools import SaveToolSet
from app.domains.content_engine.mcp.server import build_content_mcp
from migrations.data.content_registry_seed import seed_content_registry

LESSON = "00000000-0000-0000-0000-000000000901"
DOCUMENT = """Lesson: Adding fractions (JSS1, week 8)
Objective: pupils add fractions that share a denominator.
Starter (5 min): ask what 1/4 means.
Main (20 min): keep the denominator, add the numerators.
Model 1/4 + 2/4 = 3/4. Pupils try 2/5 + 1/5.
Check (10 min): 3/8 + 2/8.
"""
#: The plan's parts as a writer sends them: the lesson's own part, then each curriculum
#: objective's, by unit ID.
SECTIONS: dict[str, JsonObject] = json.loads(
    (Path(__file__).parent / "fixtures" / "plan_import" / "fraction_sections.json").read_text(
        encoding="utf-8"
    )
)
PLAN_TYPE = BuiltIn.LESSON_PLAN.value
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
        self.source_types: list[str] = []
        self.generators: list[JsonObject] = []
        #: The plans saved, by plan ID, each at its latest version.
        self.plans: dict[str, tuple[str, JsonObject]] = {}
        self.revised: list[JsonObject] = []
        #: Every version of each plan, oldest first: version ``n`` is the ``n``-th.
        self.versions: dict[str, list[tuple[str, JsonObject]]] = {}

    async def lesson(self, session_id: str) -> PlanLesson | None:
        if session_id != LESSON:
            return None
        curriculum = SessionContextPayloadBuilder().build(CONTEXT).curriculum_scope
        return PlanLesson(
            LESSON,
            {"subject": "Mathematics", "grade": "JSS1", "subtopic": "Addition of fractions"},
            list(curriculum.curriculum_objectives),
        )

    async def current(self, plan_id: str) -> PlanRecord | None:
        if plan_id not in self.plans:
            return None
        version_id, content = self.plans[plan_id]
        lesson, sections = split_plan(content)
        return PlanRecord(plan_id, LESSON, version_id, lesson, sections)

    async def at_version(self, plan_id: str, number: int) -> PlanRecord | None:
        kept = self.versions.get(plan_id, [])
        if not 1 <= number <= len(kept):
            return None
        version_id, content = kept[number - 1]
        lesson, sections = split_plan(content)
        return PlanRecord(plan_id, LESSON, version_id, lesson, sections)

    async def history(self, plan_id: str) -> VersionHistory | None:
        kept = self.versions.get(plan_id)
        if not kept:
            return None
        return VersionHistory(
            tuple(
                MaterialVersion(number=n, based_on=n - 1 or None, created_at=None)
                for n in range(1, len(kept) + 1)
            ),
            None,
        )

    async def revise(
        self,
        plan_id: str,
        session_id: str,
        content: JsonObject,
        *,
        generator: JsonObject,
        based_on: int | None = None,
        made_in: str | None = None,
    ) -> str:
        issues = await self.issues(session_id, content, strict=True)
        if issues:
            raise PlanRefusedError(issues)
        kept = self.versions[plan_id]
        version_id, saved = kept[-1] if based_on is None else kept[based_on - 1]
        if split_plan(saved) == split_plan(content):
            return version_id
        self.revised.append(content)
        self.generators.append(generator)
        self._keep(plan_id, f"LPV-REVISED-{len(self.revised)}", content)
        return self.plans[plan_id][0]

    def _keep(self, plan_id: str, version_id: str, content: JsonObject) -> None:
        self.plans[plan_id] = (version_id, content)
        self.versions.setdefault(plan_id, []).append((version_id, content))

    async def issues(
        self, session_id: str, content: JsonObject, *, strict: bool = False
    ) -> JsonObject:
        return check_manual_plan(CONTEXT, content, strict=strict).issues

    async def save(
        self,
        session_id: str,
        content: JsonObject,
        author: str | None,
        *,
        source_type: str,
        generator: JsonObject,
        made_in: str | None = None,
    ) -> str:
        issues = await self.issues(session_id, content)
        if issues:
            raise PlanRefusedError(issues)
        self.saved.append((session_id, content, author))
        self.source_types.append(source_type)
        self.generators.append(generator)
        self._keep(f"LP-IMPORTED-{len(self.saved)}", f"LPV-IMPORTED-{len(self.saved)}", content)
        return f"LPV-IMPORTED-{len(self.saved)}"


async def seed_types(db: AsyncSession) -> None:
    await (await db.connection()).run_sync(seed_content_registry)


def drafting_over(db: AsyncSession, planning: InMemoryPlanning) -> DraftingService:
    content, catalogue = SqlAlchemyEngineContent(db), CatalogueTypes(build_content_catalogue(), db)
    lessons = SqlAlchemyLessons(db)
    call = tool_caller(lambda: plan_server(db, planning), acting=as_the_app)
    return DraftingService(
        catalogue=catalogue,
        drafts=SqlAlchemyDrafts(db),
        lessons=lessons,
        planning=planning,
        content=content,
        as_content=ContentDestination(content),
        saved_by=lambda ref, tool: ToolDestination(call, ref, tool),
        drawings=TexDrawings(),
        scripted_check=plugin_tool_check(catalogue, LessonContext(lessons), call),
    )


def plan_server(db: AsyncSession, planning: InMemoryPlanning) -> MCPServer:
    """The content server over the lesson in memory, every call on the test's own session."""

    @asynccontextmanager
    async def same_session() -> AsyncIterator[AsyncSession]:
        yield db

    return build_content_mcp(
        drafting=lambda session: drafting_over(session, planning),
        content=build_content_service,
        catalogue=build_content_catalogue,
        sessions=same_session,
        tools=DraftToolSet(
            check_tools=(PLAN_CHECK_TOOL,),
            add_tools=(),
            over=lambda session: DraftTools(
                SqlAlchemyDrafts(session),
                SqlAlchemyLessons(session),
                {},
                {},
                {PLAN_CHECK_TOOL: PlanReview(planning).faults},
            ),
        ),
        saves=SaveToolSet(
            names=("save_lesson_plan",),
            over=lambda session: SaveTools(
                SqlAlchemyDrafts(session),
                CatalogueTypes(build_content_catalogue(), session).revision,
                {"save_lesson_plan": PlanDestination(planning)},
            ),
        ),
        content_files=build_content_files(),
    )
