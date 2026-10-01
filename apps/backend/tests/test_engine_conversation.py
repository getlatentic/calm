"""Content kept open with one writer: each message revises the latest version and saves the next."""

from __future__ import annotations

import re
import shutil
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import Any

import pytest
from mcp import Client
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.content_engine.infrastructure.engine import Engine, EngineRefusedError, Request
from app.domains.content_engine.infrastructure.harness import opencode
from app.domains.content_engine.infrastructure.harness.opencode import OpenCodeWriter
from app.domains.content_engine.infrastructure.harness.opencode_server import Model
from app.shared.json_types import JsonObject
from tests.content_engine_support import (
    PLAN,
    TYPE,
    ScriptedWriter,
    engine_over,
    part,
    seed_lesson,
    server_over,
)
from tests.harness_script import message_text
from tests.openai_stub import Reply, answer, stub_model, tool_call

pytestmark = pytest.mark.asyncio


class _Messages:
    """A writer that revises one unit to the next title in its list at each message."""

    def __init__(self, titles: list[tuple[str, str]]) -> None:
        self.titles = titles
        self.heard: list[str] = []

    async def write(
        self, client: Client, draft: JsonObject, lesson: JsonObject, *, feedback: str
    ) -> str:
        self.heard.append(feedback)
        unit, title = self.titles[len(self.heard) - 1]
        await client.call_tool(
            "revise_part", {"draft_id": draft["draft_id"], "unit_id": unit, "part": part(title)}
        )
        return f"Changed {unit}."


class _Kept(_Messages):
    """A writer that keeps its agent: it is opened once for the conversation and closed once."""

    def __init__(self, titles: list[tuple[str, str]]) -> None:
        super().__init__(titles)
        self.events: list[str] = []

    @asynccontextmanager
    async def keep(
        self, client: Client, draft: JsonObject, lesson: JsonObject
    ) -> AsyncIterator[_Kept]:
        self.events.append("opened")
        try:
            yield self
        finally:
            self.events.append("closed")


async def _first_version(db: AsyncSession) -> str:
    built = await engine_over(db, ScriptedWriter({"s1": [part("A")], "s2": [part("B")]})).build(
        Request(type=TYPE, plan_version_id=PLAN)
    )
    return built.saved_as


async def _titles(db: AsyncSession, content_id: str) -> tuple[int, list[str]]:
    record = await SqlAlchemyContentRecords().get(db, content_id)
    assert record is not None
    return record.version, [s["part"]["title"] for s in record.manifest["sections"]]


async def test_each_message_saves_the_next_version_of_the_same_content(db: AsyncSession) -> None:
    await seed_lesson(db)
    content_id = await _first_version(db)
    writer = _Messages([("s2", "B, simpler"), ("s1", "A, clearer")])
    engine = Engine(lambda: server_over(db), lambda: writer)

    async with engine.converse(Request(TYPE, plan_version_id=PLAN, content_id=content_id)) as chat:
        first = await chat.say("Simpler s2.")
        second = await chat.say("Clearer s1.")

    assert (first.saved_as, second.saved_as) == (content_id, content_id)
    assert writer.heard == ["Simpler s2.", "Clearer s1."]
    assert await _titles(db, content_id) == (3, ["A, clearer", "B, simpler"])


async def test_a_writer_that_keeps_its_agent_is_opened_once_and_closed_with_the_conversation(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    content_id = await _first_version(db)
    writer = _Kept([("s2", "B, simpler"), ("s1", "A, clearer")])
    engine = Engine(lambda: server_over(db), lambda: writer)

    async with engine.converse(Request(TYPE, plan_version_id=PLAN, content_id=content_id)) as chat:
        await chat.say("Simpler s2.")
        await chat.say("Clearer s1.")
        assert writer.events == ["opened"]

    assert writer.events == ["opened", "closed"]


async def test_a_conversation_is_about_content_that_exists(db: AsyncSession) -> None:
    await seed_lesson(db)
    engine = engine_over(db, ScriptedWriter({}))

    with pytest.raises(EngineRefusedError, match="content that exists"):
        async with engine.converse(Request(TYPE, plan_version_id=PLAN)):
            pass


def _plan(turns: list[list[tuple[str, str]]], summaries: list[str]) -> Reply:
    """A model that revises the units each user message asks for, then summarises the turn."""

    def drafts(body: dict[str, Any]) -> list[str]:
        users = [message_text(m) for m in body["messages"] if m["role"] == "user"]
        return [
            found.group(1)
            for found in (re.search(r"## draft_id\s+(\S+)", u) for u in users)
            if found
        ]

    def reply(body: dict[str, Any]) -> dict[str, Any]:
        messages = body["messages"]
        last_user = max(i for i, m in enumerate(messages) if m["role"] == "user")
        turn = sum(1 for m in messages if m["role"] == "user") - 1
        done = sum(1 for m in messages[last_user:] if m["role"] == "tool")
        if done >= len(turns[turn]):
            return answer(summaries[turn])
        unit, title = turns[turn][done]
        arguments = {"draft_id": drafts(body)[-1], "unit_id": unit, "part": part(title)}
        return tool_call("engine_revise_part", arguments, call_id=f"call-{turn}-{done}")

    return reply


@pytest.mark.skipif(shutil.which("opencode") is None, reason="npm i -g opencode-ai@1.18.32")
async def test_opencode_keeps_one_session_so_a_message_continues_from_the_last(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    await seed_lesson(db)
    content_id = await _first_version(db)
    opened: list[str] = []
    real = opencode.served

    def counting(*arguments: Any, **keywords: Any) -> Any:
        opened.append("served")
        return real(*arguments, **keywords)

    monkeypatch.setattr(opencode, "served", counting)
    script = _plan(
        [[("s2", "B, simpler")], [("s1", "A, clearer")]], ["Simplified s2.", "Clarified s1."]
    )
    with stub_model(script) as (stub, base_url):
        model = Model("stub-model", base_url, "k")
        engine = Engine(lambda: server_over(db), lambda: OpenCodeWriter(model))
        request = Request(TYPE, plan_version_id=PLAN, content_id=content_id)
        async with engine.converse(request) as chat:
            first = await chat.say("Simpler s2.")
            second = await chat.say("Clearer s1.")

    assert (first.summary, second.summary) == ("Simplified s2.", "Clarified s1.")
    assert opened == ["served"]
    assert await _titles(db, content_id) == (3, ["A, clearer", "B, simpler"])
    second_turn = next(
        body
        for body in stub.requests
        if sum(1 for m in body["messages"] if m["role"] == "user") == 2
    )
    users = [message_text(m) for m in second_turn["messages"] if m["role"] == "user"]
    assert "## lesson" in users[0] and "## lesson" not in users[1]
    assert "Simpler s2." in users[0] and "Clearer s1." in users[1]
    assert any(
        m["role"] == "assistant" and "Simplified s2." in message_text(m)
        for m in second_turn["messages"]
    )
