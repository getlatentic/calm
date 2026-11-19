"""Call a tool a plugin lists, on its own server or on the one it links to."""

from __future__ import annotations

import asyncio
import json
import os
from collections.abc import Awaitable, Callable, Mapping, Sequence
from contextlib import AsyncExitStack

from mcp import Client
from mcp.server import MCPServer
from mcp.types import CallToolResult, TextContent

from calm.engine.tools import Acting, acting_as_nobody, open_client
from calm.json_types import JsonObject
from calm.specification.mcp_refs import McpServerRef

#: Long enough for a tool that reads a draft with a model.
TIMEOUT_SECONDS = 180


class ToolCallError(RuntimeError):
    """A plugin's tool failed, or did not answer with a JSON object.

    ``refusal`` is what the tool itself said, without the server and tool it came from.
    """

    def __init__(self, message: str, refusal: str | None = None) -> None:
        super().__init__(message)
        self.refusal = refusal if refusal is not None else message


def _text(result: CallToolResult) -> str:
    return "".join(c.text for c in result.content if isinstance(c, TextContent))


def _answer_of(result: CallToolResult) -> JsonObject:
    """What a tool answers, as structured content or as JSON text."""
    answer: object = result.structured_content
    if answer is None:
        try:
            answer = json.loads(_text(result))
        except ValueError as error:
            raise ToolCallError(f"the tool wrote no JSON: {error}") from error
    if not isinstance(answer, dict):
        raise ToolCallError("the tool answers a JSON object")
    return {str(key): value for key, value in answer.items()}


def tool_caller(
    own_server: Callable[[], MCPServer],
    environ: Mapping[str, str] = os.environ,
    acting: Acting = acting_as_nobody,
) -> Callable[[McpServerRef, str, JsonObject], Awaitable[JsonObject]]:
    """Calls a tool with its arguments and returns the object it answers.

    A link that is a path reaches ``own_server`` inside this process, inside ``acting``. Any
    other link is reached over streamable HTTP with the token its ref names. Every call has a
    time limit.
    """

    async def call(ref: McpServerRef, tool: str, arguments: JsonObject) -> JsonObject:
        async with asyncio.timeout(TIMEOUT_SECONDS), AsyncExitStack() as stack:
            if ref.own:
                stack.enter_context(acting(None))
                client = await stack.enter_async_context(Client(own_server()))
            else:
                client = await open_client(stack, ref, environ)
            result = await client.call_tool(tool, arguments)
        if result.is_error:
            said = _text(result)
            raise ToolCallError(f"{ref.name}.{tool} failed: {said}", refusal=said)
        return _answer_of(result)

    return call


#: What a tool that is not run answers: neither a check nor an adding tool objects to it.
NOT_RUN: JsonObject = {"faults": [], "additions": {}}


class LocalTools:
    """Calls a plugin's tools in a run with no app.

    A tool a plugin names on its own server is answered by the first of ``servers`` that has
    it. A tool none of them has is not run: it is listed in ``not_run``, so the run can say what
    was not checked. A tool on any other server is called there, as ``tool_caller`` calls it.
    """

    def __init__(
        self,
        servers: Sequence[Callable[[], MCPServer]],
        environ: Mapping[str, str] = os.environ,
    ) -> None:
        self._servers = servers
        self._environ = environ
        self._offered: list[frozenset[str]] | None = None
        self.not_run: list[str] = []

    async def call(self, ref: McpServerRef, tool: str, arguments: JsonObject) -> JsonObject:
        if not ref.own:
            return await tool_caller(MCPServer, self._environ)(ref, tool, arguments)
        server = await self._server_with(tool)
        if server is None:
            if f"{ref.name}.{tool}" not in self.not_run:
                self.not_run.append(f"{ref.name}.{tool}")
            return dict(NOT_RUN)
        async with asyncio.timeout(TIMEOUT_SECONDS), Client(server()) as client:
            result = await client.call_tool(tool, arguments)
        if result.is_error:
            said = _text(result)
            raise ToolCallError(f"{ref.name}.{tool} failed: {said}", refusal=said)
        return _answer_of(result)

    async def _server_with(self, tool: str) -> Callable[[], MCPServer] | None:
        if self._offered is None:
            self._offered = [await _tools_of(server) for server in self._servers]
        return next(
            (
                server
                for server, names in zip(self._servers, self._offered, strict=True)
                if tool in names
            ),
            None,
        )


async def _tools_of(server: Callable[[], MCPServer]) -> frozenset[str]:
    async with Client(server()) as client:
        return frozenset(tool.name for tool in (await client.list_tools()).tools)
