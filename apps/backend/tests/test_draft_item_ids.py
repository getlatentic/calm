"""A draft's list items keep their IDs from one tool call to the next, through the database."""

from __future__ import annotations

import json
from typing import Any

import pytest
from mcp import Client

from app.domains.content_engine.mcp.caller import as_the_app
from tests.content_engine_support import PLAN, TYPE, seed_lesson, server_over

pytestmark = pytest.mark.asyncio


def _example(problem: str) -> dict[str, str]:
    return {"problem": problem, "solution": "3/4"}


async def _call(client: Client, tool: str, arguments: dict[str, Any]) -> Any:
    result = await client.call_tool(tool, arguments)
    return json.loads(result.content[0].text)  # type: ignore[union-attr]


async def test_an_id_names_the_same_item_after_an_earlier_one_is_removed(db) -> None:  # type: ignore[no-untyped-def]
    await seed_lesson(db)
    first = {"title": "A", "examples": [_example("1"), _example("2"), _example("3")]}
    with as_the_app():
        async with Client(server_over(db)) as client:
            draft_id = (
                await _call(client, "start_draft", {"type": TYPE, "plan_version_id": PLAN})
            )["draft_id"]
            ids = {"draft_id": draft_id, "unit_id": "s1"}
            added = await _call(client, "add_part", {**ids, "part": first})
            await _call(client, "revise_part", {**ids, "part": {"examples": {"#1": None}}})
            change = {"#3": {"problem": "3, changed"}, "+1": _example("4")}
            await _call(client, "revise_part", {**ids, "part": {"examples": change}})
            read = await _call(client, "read_draft", {"draft_id": draft_id, "fields": ["parts"]})

    assert list(added["part"]["examples"]) == ["#1", "#2", "#3"]
    assert read["parts"]["s1"]["examples"] == {
        "#2": _example("2"),
        "#3": _example("3, changed"),
        "#4": _example("4"),
    }
