"""A draft goes through the core's MCP tools, one part per objective, into content in memory.

The client calls the tools a writer calls, so the server, the drafting service, the part
schema and the in-memory stores all run; only the content types and the lesson are stood in for.
"""

from __future__ import annotations

import json
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import replace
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
SESSION_ID = "lesson-1"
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

    async def note_sections(self, plan_version_id: str) -> dict[str, str]:
        return {}

    async def concluded(self, plan_version_id: str) -> bool:
        return False

    async def same_plan(self, plan_version_id: str, other: str) -> bool:
        return plan_version_id == other

    async def current_plan_version(self, session_id: str) -> str | None:
        return PLAN_ID if session_id == SESSION_ID else None


class _NoPeriods:
    async def lesson(self, session_id: str) -> None:
        return None


class _Draws:
    async def problem(self, source: str) -> str | None:
        return None


def _server(
    content: InMemoryContentStore, *, refuse: bool = False, chat_id: str | None = None
) -> MCPServer:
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
            yield Desk(drafting, "researcher", chat_id=chat_id)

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
async def test_a_type_made_from_a_plan_version_opens_on_the_lessons_draft_plan() -> None:
    """The lesson's only plan is a draft nobody approved: the material is made from it."""
    async with Client(_server(InMemoryContentStore())) as client:
        draft = await _json(client, "start_draft", {"type": TYPE.slug, "session_id": SESSION_ID})
    assert draft["lesson_uri"] == f"lesson://{PLAN_ID}"


@pytest.mark.asyncio
async def test_a_lesson_with_no_plan_is_refused_for_a_type_made_from_one() -> None:
    async with Client(_server(InMemoryContentStore())) as client:
        refused = await client.call_tool(
            "start_draft", {"type": TYPE.slug, "session_id": "lesson-without-a-plan"}
        )
    assert refused.is_error and "write the lesson plan first" in text_of(refused)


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


async def _made(content: InMemoryContentStore) -> str:
    """An exit ticket saved as content: its version 1."""
    async with Client(_server(content)) as client:
        draft = await _json(client, "start_draft", {"type": TYPE.slug, "plan_version_id": PLAN_ID})
        for unit in ("lo-fx01-01", "lo-fx01-02"):
            part = {"question": f"Q {unit}", "answer": "A"}
            await _json(
                client, "add_part", {"draft_id": draft["draft_id"], "unit_id": unit, "part": part}
            )
        saved = await _json(client, "submit_draft", {"draft_id": draft["draft_id"]})
    return str(saved["saved_as"])


async def _changed(
    content: InMemoryContentStore, content_id: str, chat: str, answer: str, **base: int
) -> JsonObject:
    """One chat's change to the first question's answer: the draft it opened."""
    async with Client(_server(content, chat_id=chat)) as client:
        opening: JsonObject = {
            "type": TYPE.slug,
            "plan_version_id": PLAN_ID,
            "content_id": content_id,
            **base,
        }
        draft = await _json(client, "start_draft", opening)
        part = {"question": "Q lo-fx01-01", "answer": answer}
        await _json(
            client,
            "revise_part",
            {"draft_id": draft["draft_id"], "unit_id": "lo-fx01-01", "part": part},
        )
        await _json(client, "submit_draft", {"draft_id": draft["draft_id"]})
    return draft


def _made_versions(
    content: InMemoryContentStore, content_id: str
) -> list[tuple[int, int | None, str | None]]:
    return [(v.number, v.based_on, v.chat_id) for v, _ in content.versions[content_id]]


@pytest.mark.asyncio
async def test_a_chat_changes_the_version_the_teacher_chose_and_carries_on_from_its_own() -> None:
    content = InMemoryContentStore()
    item = await _made(content)
    content.approved[item] = 1
    await _changed(content, item, "chat-a", "from a")

    async with Client(_server(content, chat_id="chat-b")) as client:
        opening: JsonObject = {"type": TYPE.slug, "plan_version_id": PLAN_ID, "content_id": item}
        unchosen = await client.call_tool("start_draft", opening)
    assert unchosen.is_error and "choose_version" in text_of(unchosen)

    chosen = await _changed(content, item, "chat-b", "from b", base_version=1)
    again = await _changed(content, item, "chat-b", "from b again")
    first = await _changed(content, item, "chat-a", "from a again")

    assert chosen["based_on"] == 1 and again["based_on"] == 3 and first["based_on"] == 2
    assert _made_versions(content, item) == [
        (1, None, None),
        (2, 1, "chat-a"),
        (3, 1, "chat-b"),
        (4, 3, "chat-b"),
        (5, 2, "chat-a"),
    ]


@pytest.mark.asyncio
async def test_a_version_never_made_is_refused_before_a_draft_opens() -> None:
    content = InMemoryContentStore()
    item = await _made(content)
    async with Client(_server(content)) as client:
        opening: JsonObject = {
            "type": TYPE.slug,
            "plan_version_id": PLAN_ID,
            "content_id": item,
            "base_version": 7,
        }
        refused = await client.call_tool("start_draft", opening)
    assert refused.is_error and "has no version 7" in text_of(refused)


@pytest.mark.asyncio
async def test_content_stored_without_its_parts_reopens_in_the_parts_its_version_keeps() -> None:
    content = InMemoryContentStore()
    item = await _made(content)
    kept: JsonObject = {
        "lo-fx01-01": {"question": "Kept Q1", "answer": "A"},
        "lo-fx01-02": {"question": "Kept Q2", "answer": "A"},
    }
    first = replace(content.saved[item], manifest={"steps": []}, parts=kept)
    content.saved[item] = first
    content.versions[item] = [(content.versions[item][0][0], first)]

    draft = await _changed(content, item, "chat-a", "B")

    assert draft["based_on"] == 1
    sections = content.saved[item].manifest["sections"]
    assert isinstance(sections, list)
    assert [s["part"] for s in sections if isinstance(s, dict)] == [
        {"question": "Q lo-fx01-01", "answer": "B"},
        {"question": "Kept Q2", "answer": "A"},
    ]
