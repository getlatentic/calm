"""A draft goes through the core's MCP tools, one part per objective, into content in memory.

The client calls the tools a writer calls, so the server, the drafting service, the part
schema and the in-memory stores all run; only the content types and the lesson are stood in for.
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from pathlib import Path

import pytest
from mcp import Client
from mcp.server import MCPServer
from mcp.server.mcpserver import Context

from calm.drafts.draft import DraftError
from calm.engine.drafting.content_destination import ContentDestination
from calm.engine.drafting.memory import InMemoryContentStore, InMemoryDraftStore
from calm.engine.drafting.service import DraftingService
from calm.engine.server import AccessRefusedError, Desk, add_draft_tools
from calm.engine.tools import text_of
from calm.json_types import JsonObject
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.plugins.content_types import Audience, ContentTypeDefinition, Engine, Level
from calm.specification.specification import ContentSpecification

PLAN = SessionPlanView.model_validate(
    json.loads((Path(__file__).parent / "engine" / "plan.json").read_text(encoding="utf-8"))
)
PLAN_ID = "plan-1"
TYPE = ContentTypeDefinition(
    slug="exit-ticket",
    kind="exit_ticket",
    label="Exit ticket",
    audience=Audience.LEARNER,
    engine=Engine.MCP,
    made_from_a_plan_version=True,
    position=10,
)
SPEC = ContentSpecification.from_record(
    {
        "kind": "exit_ticket",
        "revision": 1,
        "material": "one question per objective, asked at the end of the lesson",
        "audience": "{reader}",
        "levels": ["class_level"],
        "requirements": ["each question checks its objective"],
        "unit": "lesson_objective",
        "parts": [
            {"name": "question", "description": "The question", "type": "markdown"},
            {"name": "answer", "description": "Its answer", "type": "markdown"},
        ],
    }
)


class _Types:
    async def type(self, slug: str) -> ContentTypeDefinition:
        if slug != TYPE.slug:
            raise DraftError(f"there is no content type {slug!r}")
        return TYPE

    async def retired(self, slug: str) -> bool:
        return False

    async def drafting_spec(
        self, slug: str, level: Level, generator: str | None
    ) -> ContentSpecification:
        return SPEC

    async def revision(self, slug: str, revision: int) -> ContentSpecification:
        return SPEC

    async def current(self, slug: str) -> ContentSpecification | None:
        return SPEC

    async def skills_for_writer(self, spec: ContentSpecification) -> list[JsonObject]:
        return []

    async def provenance(self, definition: ContentTypeDefinition, revision: int) -> JsonObject:
        return {"ref": "test-writer"}

    async def drafted_by_engine(self, definition: ContentTypeDefinition) -> bool:
        return True


class _Lessons:
    async def plan(self, plan_version_id: str) -> SessionPlanView | None:
        return PLAN if plan_version_id == PLAN_ID else None

    async def approved_note_sections(self, plan_version_id: str) -> dict[str, str]:
        return {}

    async def concluded(self, plan_version_id: str) -> bool:
        return False


class _NoPeriods:
    async def lesson(self, session_id: str) -> None:
        return None


class _Draws:
    async def problem(self, source: str) -> str | None:
        return None


def _server(content: InMemoryContentStore, *, refuse: bool = False) -> MCPServer:
    drafting = DraftingService(
        catalogue=_Types(),
        drafts=InMemoryDraftStore(),
        lessons=_Lessons(),
        planning=_NoPeriods(),  # type: ignore[arg-type]
        content=content,
        as_content=ContentDestination(content),
        saved_by=lambda ref, tool: ContentDestination(content),
        drawings=_Draws(),
    )

    async def refused(_: object) -> None:
        raise AccessRefusedError("not your lesson")

    @asynccontextmanager
    async def desks(ctx: Context) -> AsyncIterator[Desk]:
        if refuse:
            yield Desk(drafting, "someone", may_make=refused)
        else:
            yield Desk(drafting, "researcher")

    server = MCPServer("drafts")
    add_draft_tools(server, desks)
    return server


async def _json(client: Client, tool: str, arguments: JsonObject) -> JsonObject:
    result = await client.call_tool(tool, arguments)
    assert not result.is_error, text_of(result)
    loaded = json.loads(text_of(result))
    assert isinstance(loaded, dict)
    return loaded


@pytest.mark.asyncio
async def test_a_draft_is_written_one_part_per_objective_and_saved_as_content() -> None:
    content = InMemoryContentStore()
    async with Client(_server(content)) as client:
        draft = await _json(client, "start_draft", {"type": TYPE.slug, "plan_version_id": PLAN_ID})
        units = draft["units"]
        assert isinstance(units, list)
        for unit in units:
            assert isinstance(unit, dict)
            await _json(
                client,
                "add_part",
                {
                    "draft_id": draft["draft_id"],
                    "unit_id": unit["unit_id"],
                    "part": {"question": f"Q for {unit['unit_id']}", "answer": "A"},
                },
            )
        saved = await _json(client, "submit_draft", {"draft_id": draft["draft_id"]})

    stored = content.saved[str(saved["saved_as"])]
    assert [unit["unit_id"] for unit in units if isinstance(unit, dict)] == [
        "lo-fx01-01",
        "lo-fx01-02",
    ]
    sections = stored.manifest["sections"]
    assert isinstance(sections, list) and len(sections) == 2
    assert content.refs[stored.content_id]["generator"] == {"ref": "test-writer"}


@pytest.mark.asyncio
async def test_a_part_that_breaks_its_schema_is_refused_with_the_reason() -> None:
    async with Client(_server(InMemoryContentStore())) as client:
        draft = await _json(client, "start_draft", {"type": TYPE.slug, "plan_version_id": PLAN_ID})
        result = await client.call_tool(
            "add_part",
            {"draft_id": draft["draft_id"], "unit_id": "lo-fx01-01", "part": {"question": "Q"}},
        )

    assert result.is_error
    assert "answer" in text_of(result)


@pytest.mark.asyncio
async def test_a_caller_the_desk_refuses_starts_no_draft() -> None:
    async with Client(_server(InMemoryContentStore(), refuse=True)) as client:
        result = await client.call_tool(
            "start_draft", {"type": TYPE.slug, "plan_version_id": PLAN_ID}
        )

    assert result.is_error
    assert "not your lesson" in text_of(result)
