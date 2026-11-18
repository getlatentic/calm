"""A draft whose spec names a saving tool is stored by it; its refusals reach the writer."""

from __future__ import annotations

from types import SimpleNamespace
from typing import Any

import pytest
from calm.drafts.draft import DraftError
from calm.json_types import JsonObject
from calm.specification.mcp_refs import McpServerRef

from app.domains.content_engine.application.plugin_tools import ToolAnswerError
from app.domains.content_engine.infrastructure.tool_calls import ToolCallError
from app.domains.content_engine.infrastructure.tool_destination import ToolDestination

pytestmark = pytest.mark.asyncio

OWN = McpServerRef("lpcg", "/mcp", (), saves=("save_class_test",))
DRAFT: Any = SimpleNamespace(draft_id="CD-1")


def _destination(answer: JsonObject, seen: list[JsonObject]) -> ToolDestination:
    async def call(ref: McpServerRef, tool: str, arguments: JsonObject) -> JsonObject:
        seen.append({"tool": f"{ref.name}.{tool}", **arguments})
        return answer

    return ToolDestination(call, OWN, "save_class_test")


async def test_saving_sends_the_draft_and_its_generator_and_answers_what_it_is_saved_as() -> None:
    seen: list[JsonObject] = []
    generator: JsonObject = {"harness": "engine", "ref": "class-test-writer"}

    saved = await _destination({"saved_as": "AT-9"}, seen).save(None, DRAFT, None, generator)  # type: ignore[arg-type]

    assert saved == "AT-9"
    assert seen == [{"tool": "lpcg.save_class_test", "draft_id": "CD-1", "generator": generator}]


async def test_a_preview_asks_the_tool_and_stores_nothing() -> None:
    seen: list[JsonObject] = []

    preview = await _destination({"preview": {"items": []}}, seen).preview(None, DRAFT)  # type: ignore[arg-type]

    assert preview == {"items": []}
    assert seen == [{"tool": "lpcg.save_class_test", "draft_id": "CD-1", "preview": True}]


async def test_what_the_tool_refuses_reaches_the_writer_in_its_own_words() -> None:
    async def refuses(ref: McpServerRef, tool: str, arguments: JsonObject) -> JsonObject:
        said = "the plan version has no subtopic"
        raise ToolCallError(f"lpcg.{tool} failed: {said}", refusal=said)

    with pytest.raises(DraftError) as refused:
        await ToolDestination(refuses, OWN, "save_class_test").save(None, DRAFT, None, {})  # type: ignore[arg-type]

    assert str(refused.value) == "the plan version has no subtopic"


@pytest.mark.parametrize("answer", [{}, {"saved_as": ""}, {"saved_as": 3}])
async def test_a_tool_that_answers_no_saved_id_stops_the_save(answer: JsonObject) -> None:
    with pytest.raises(ToolAnswerError, match="saved_as"):
        await _destination(answer, []).save(None, DRAFT, None, {})  # type: ignore[arg-type]
