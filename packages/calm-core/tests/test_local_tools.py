"""In a run with no app, a plugin's own tools are answered by the installed servers that have them.

A tool none of them has is not run, and the run lists it, so what was not checked is said.
"""

from __future__ import annotations

import pytest
from mcp.server import MCPServer
from mcp.server.mcpserver.exceptions import ToolError

from calm.engine.tool_calls import NOT_RUN, LocalTools, ToolCallError
from calm.json_types import JsonObject
from calm.specification.mcp_refs import McpServerRef

OWN = McpServerRef("lpcg", "/mcp", (), checks=("check_it", "check_elsewhere"))


def _server() -> MCPServer:
    server = MCPServer("materials")

    @server.tool()
    def check_it(draft: JsonObject) -> JsonObject:
        """Faults when the draft is empty."""
        return {"faults": [] if draft.get("sections") else ["the draft is empty"]}

    @server.tool()
    def refuses(draft: JsonObject) -> JsonObject:
        """Always fails."""
        raise ToolError("cannot read this draft")

    return server


@pytest.mark.asyncio
async def test_a_tool_an_installed_server_has_is_called_there() -> None:
    tools = LocalTools([_server])

    answer = await tools.call(OWN, "check_it", {"draft_id": "d-1", "draft": {"sections": []}})

    assert answer == {"faults": ["the draft is empty"]}
    assert tools.not_run == []


@pytest.mark.asyncio
async def test_a_tool_no_installed_server_has_is_listed_as_not_run() -> None:
    tools = LocalTools([_server])

    first = await tools.call(OWN, "check_elsewhere", {"draft_id": "d-1"})
    await tools.call(OWN, "check_elsewhere", {"draft_id": "d-1"})

    assert first == NOT_RUN
    assert tools.not_run == ["lpcg.check_elsewhere"]


@pytest.mark.asyncio
async def test_a_tool_that_fails_says_why_in_its_own_words() -> None:
    tools = LocalTools([_server])

    with pytest.raises(ToolCallError) as failed:
        await tools.call(OWN, "refuses", {"draft": {}})

    assert "cannot read this draft" in failed.value.refusal
