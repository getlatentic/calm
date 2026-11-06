"""Call the check tool a plugin lists, on the app's own MCP server or on the one it links to."""

from __future__ import annotations

import asyncio
import json
import os
from collections.abc import Awaitable, Callable, Mapping
from contextlib import AsyncExitStack

from mcp import Client
from mcp.server import MCPServer
from mcp.types import CallToolResult, TextContent

from app.domains.artefacts.core.domain.mcp_refs import McpServerRef
from app.domains.content_engine.infrastructure.tools import open_client
from app.domains.content_engine.mcp.caller import as_the_app
from app.shared.json_types import JsonObject

TIMEOUT_SECONDS = 60


class CheckToolError(RuntimeError):
    """A plugin's check tool did not answer with a list of faults."""


def _faults_of(result: CallToolResult) -> list[str]:
    """The ``faults`` a check tool answers, as structured content or as JSON text."""
    answer: object = result.structured_content
    if answer is None:
        text = "".join(c.text for c in result.content if isinstance(c, TextContent))
        try:
            answer = json.loads(text)
        except ValueError as error:
            raise CheckToolError(f"the check wrote no JSON: {error}") from error
    faults = answer.get("faults") if isinstance(answer, dict) else None
    if not isinstance(faults, list) or not all(isinstance(fault, str) for fault in faults):
        raise CheckToolError('the check answers {"faults": [...]}, one string for each fault')
    return faults


def tool_caller(
    own_server: Callable[[], MCPServer], environ: Mapping[str, str] = os.environ
) -> Callable[[McpServerRef, str, JsonObject], Awaitable[list[str]]]:
    """Calls a check tool with a draft's ID and returns the faults it answers.

    A link that is a path reaches ``own_server`` inside this process, as the app. Any other link
    is reached over streamable HTTP with the token its ref names. Every call has a time limit.
    """

    async def call(ref: McpServerRef, tool: str, arguments: JsonObject) -> list[str]:
        async with asyncio.timeout(TIMEOUT_SECONDS), AsyncExitStack() as stack:
            if ref.own:
                stack.enter_context(as_the_app())
                client = await stack.enter_async_context(Client(own_server()))
            else:
                client = await open_client(stack, ref, environ)
            result = await client.call_tool(tool, arguments)
        if result.is_error:
            text = "".join(c.text for c in result.content if isinstance(c, TextContent))
            raise CheckToolError(f"{ref.name}.{tool} failed: {text}")
        return _faults_of(result)

    return call
