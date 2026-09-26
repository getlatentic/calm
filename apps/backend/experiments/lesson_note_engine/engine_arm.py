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
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.db.concluded_record import is_concluded
from app.db.session import engine as db_engine
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.content.domain.types import Audience
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.wiring import build_content_service
from app.domains.content_engine.application.content_destination import ContentDestination
from app.domains.content_engine.application.drafting import DraftingService
from app.domains.content_engine.infrastructure.checker import PartChecker
from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent
from app.domains.content_engine.infrastructure.drafts import SqlAlchemyDrafts
from app.domains.content_engine.infrastructure.drawings import TexDrawings
from app.domains.content_engine.infrastructure.engine import Engine, Request
from app.domains.content_engine.infrastructure.lessons import SqlAlchemyLessons
from app.domains.content_engine.infrastructure.planning import LessonPlanning
from app.domains.content_engine.infrastructure.writer import EngineWriter
from app.domains.content_engine.mcp.server import build_content_mcp
from app.domains.replay.application.recorder import replay_context
from app.shared.json_types import JsonObject, JsonValue
from app.shared.llm_markup import reader_ready
from app.shared.session_plan_view import SessionPlanView

CANDIDATE = json.loads((Path(__file__).with_name("candidate.json")).read_text(encoding="utf-8"))


def without_blocks(plan: SessionPlanView) -> SessionPlanView:
    """The plan with each step's blocks taken out, leaving its title, summary and activities."""
    return plan.model_copy(
        update={"steps": [step.model_copy(update={"blocks": []}) for step in plan.steps]}
    )


class PlanOnlyLessons(SqlAlchemyLessons):
    """The lesson without its approved note, which arm A never reads either.

    With ``blocks`` false the plan's steps lose their blocks too, as arm A's do.
    """

    def __init__(self, *, blocks: bool = True) -> None:
        self._blocks = blocks

    async def plan(self, db: AsyncSession, plan_version_id: str) -> SessionPlanView | None:
        plan = await super().plan(db, plan_version_id)
        return plan if plan is None or self._blocks else without_blocks(plan)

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


def _server(db: AsyncSession, *, blocks: bool) -> MCPServer:
    @asynccontextmanager
    async def same_session() -> AsyncIterator[AsyncSession]:
        yield db

    def drafting() -> DraftingService:
        content = SqlAlchemyEngineContent()
        return DraftingService(
            catalogue=build_content_catalogue(),
            drafts=SqlAlchemyDrafts(),
            lessons=PlanOnlyLessons(blocks=blocks),
            planning=LessonPlanning(),
            content=content,
            destinations={},
            engine_destination=ContentDestination(content),
            drawings=TexDrawings(),
        )

    return build_content_mcp(
        drafting=drafting,
        content=build_content_service,
        catalogue=build_content_catalogue,
        sessions=same_session,
    )


async def _writable(db: AsyncSession, plan_version_id: str) -> str:
    """The plan version the engine may draft against: itself, or a copy of a concluded one.

    A concluded lesson's record takes no new content, even in a transaction that is rolled
    back, so the engine drafts against an open copy of its plan that the rollback removes.
    """
    if not await is_concluded(db, plan_version_id):
        return plan_version_id
    source = await db.scalar(select(PlanVersion).where(PlanVersion.version_id == plan_version_id))
    assert source is not None
    copy_id = f"{plan_version_id}-COPY"
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    db.add(
        PlanVersion(
            version_id=copy_id,
            plan_id=f"{source.plan_id}-COPY",
            source_type=source.source_type,
            session_plan=source.session_plan,
            status=source.status,
        )
    )
    await db.flush()
    return copy_id


async def engine_notes(
    plan: SessionPlanView,
    plan_version_id: str,
    lm: dspy.BaseLM,
    *,
    candidate: JsonObject | None = None,
    blocks: bool = True,
) -> dict[str, str]:
    """Each step's note as markdown, by step ID, written with ``candidate``'s type and spec."""
    chosen = candidate or CANDIDATE
    async with _rolled_back() as db:
        await build_content_catalogue().register(
            db,
            slug=str(chosen["type"]),
            label=str(chosen["label"]),
            audience=Audience(str(chosen["audience"])),
            made_from_a_plan_version=True,
            spec_fields=chosen["spec"],
            created_by="lesson-note-comparison",
        )
        with replay_context(
            kind="lesson_note_comparison", arm="engine", correlation_id=plan_version_id
        ):
            writable = await _writable(db, plan_version_id)
            engine = Engine(
                lambda: _server(db, blocks=blocks),
                lambda: EngineWriter(lm),
                lambda: PartChecker(lm),
            )
            built = await engine.build(Request(str(chosen["type"]), plan_version_id=writable))
    sections = built.content["sections"]
    assert isinstance(sections, list)
    return {
        str(section["unit_id"]): note_markdown(section["part"])
        for section in sections
        if isinstance(section, dict) and isinstance(section["part"], dict)
    }


def _entries(value: JsonValue) -> list[JsonObject]:
    return [entry for entry in value if isinstance(entry, dict)] if isinstance(value, list) else []


def _solution(example: JsonObject) -> str:
    lines = [
        f"{step['working']}  \n*{step['commentary']}*" for step in _entries(example.get("solution"))
    ]
    return "\n\n".join([*lines, f"**Answer:** {example['answer']}"])


def _figures(part: JsonObject) -> list[str]:
    """Each drawing under its caption: the caption is tidied, the TikZ stays as it was drawn."""
    shown = []
    for number, figure in enumerate(_entries(part.get("figures")), start=1):
        caption = reader_ready(f"**Figure {number}.** {figure['caption']}")
        shown.append(f"{caption}\n\n\\begin{{center}}\n{figure['drawing']}\n\\end{{center}}")
    return shown


def _constructions(part: JsonObject) -> list[str]:
    """Each construction: its title, its numbered procedure, then the drawing the app made."""
    shown = []
    for number, item in enumerate(_entries(part.get("constructions")), start=1):
        made = item.get("construction")
        if not isinstance(made, dict):
            continue
        procedure = made.get("procedure")
        lines = procedure if isinstance(procedure, list) else []
        steps = "\n".join(f"{index}. {line}" for index, line in enumerate(lines, start=1))
        heading = reader_ready(f"**Construction {number}.** {item['title']}\n\n{steps}")
        shown.append(f"{heading}\n\n\\begin{{center}}\n{made['drawing']}\n\\end{{center}}")
    return shown


def note_markdown(part: JsonObject) -> str:
    """One step's note: explanation, figures, worked examples with solutions, then classwork.

    Only the text is tidied for the reader; a drawing is TikZ and goes out as it was checked.
    """
    text = [str(part["explanation"])] if part.get("explanation") else []
    for number, example in enumerate(_entries(part.get("worked_examples")), start=1):
        text.append(
            f"#### Example {number}.\n\n{example['problem']}\n\n"
            f"**Solution**\n\n{_solution(example)}"
        )
    classwork = _entries(part.get("classwork"))
    if classwork:
        text.append("#### Classwork")
        text.extend(
            f"**Question {number}.**\n\n{item['question']}\n\n*Answer:*\n\n{item['answer']}"
            for number, item in enumerate(classwork, start=1)
        )
    tidied = [reader_ready(block) for block in text]
    lead = tidied[:1] if part.get("explanation") else []
    return "\n\n".join([*lead, *_figures(part), *_constructions(part), *tidied[len(lead) :]])
