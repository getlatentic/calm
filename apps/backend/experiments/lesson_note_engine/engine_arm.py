"""Arm B: the content engine writing the same note, as a type registered for this run only.

The type, its spec, the draft and the content live in one transaction that is rolled back
when the arm ends, so the engine runs exactly as it does for any registered type and
nothing it stores outlives the run.
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

import dspy
from mcp.server import MCPServer
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db.session import engine as db_engine
from app.domains.artefacts.lesson_note.domain.note import NoteStepDraft
from app.domains.content.domain.types import Audience
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.wiring import build_content_service
from app.domains.content_engine.application.content_destination import ContentDestination
from app.domains.content_engine.application.drafting import DraftingService
from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent
from app.domains.content_engine.infrastructure.drafts import SqlAlchemyDrafts
from app.domains.content_engine.infrastructure.engine import Engine, Request
from app.domains.content_engine.infrastructure.lessons import SqlAlchemyLessons
from app.domains.content_engine.infrastructure.planning import LessonPlanning
from app.domains.content_engine.infrastructure.writer import EngineWriter
from app.domains.content_engine.mcp.server import build_content_mcp
from app.domains.replay.application.recorder import replay_context
from app.shared.session_plan_view import SessionPlanView

CANDIDATE = json.loads((Path(__file__).with_name("candidate.json")).read_text(encoding="utf-8"))


class PlanOnlyLessons(SqlAlchemyLessons):
    """The lesson without its approved note, which arm A never reads either."""

    async def approved_note_sections(
        self, db: AsyncSession, plan_version_id: str
    ) -> dict[str, str]:
        return {}


@asynccontextmanager
async def _rolled_back() -> AsyncIterator[AsyncSession]:
    """One session whose commits are savepoints inside a transaction that is rolled back."""
    async with db_engine.connect() as connection:
        outer = await connection.begin()
        session = async_sessionmaker(
            bind=connection, expire_on_commit=False, join_transaction_mode="create_savepoint"
        )()
        try:
            yield session
        finally:
            await session.close()
            await outer.rollback()


def _server(db: AsyncSession) -> MCPServer:
    @asynccontextmanager
    async def same_session() -> AsyncIterator[AsyncSession]:
        yield db

    def drafting() -> DraftingService:
        content = SqlAlchemyEngineContent()
        return DraftingService(
            catalogue=build_content_catalogue(),
            drafts=SqlAlchemyDrafts(),
            lessons=PlanOnlyLessons(),
            planning=LessonPlanning(),
            content=content,
            destinations={},
            engine_destination=ContentDestination(content),
        )

    return build_content_mcp(
        drafting=drafting,
        content=build_content_service,
        catalogue=build_content_catalogue,
        sessions=same_session,
    )


async def engine_notes(
    plan: SessionPlanView, plan_version_id: str, lm: dspy.BaseLM
) -> dict[str, str]:
    """Each step's note as markdown, by step ID, rendered as arm A renders its own."""
    async with _rolled_back() as db:
        await build_content_catalogue().register(
            db,
            slug=CANDIDATE["type"],
            label=CANDIDATE["label"],
            audience=Audience(CANDIDATE["audience"]),
            made_from_a_plan_version=True,
            spec_fields=CANDIDATE["spec"],
            created_by="lesson-note-comparison",
        )
        with replay_context(
            kind="lesson_note_comparison", arm="engine", correlation_id=plan_version_id
        ):
            built = await Engine(lambda: _server(db), lambda: EngineWriter(lm)).build(
                Request(CANDIDATE["type"], plan_version_id=plan_version_id)
            )
    return {
        section["unit_id"]: NoteStepDraft.model_validate(section["part"]).as_markdown()
        for section in built.content["sections"]
    }
