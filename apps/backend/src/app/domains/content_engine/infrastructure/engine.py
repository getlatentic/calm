"""One run of the engine: open a draft, have the writer fill it, check it, submit it.

The run goes through the MCP server in memory, so the app's writer is held to exactly the
tools, checks and schema an outside client is.
"""

from __future__ import annotations

import json
from collections.abc import Callable
from dataclasses import dataclass

from mcp import Client
from mcp.server import MCPServer
from mcp.types import TextResourceContents

from app.domains.content_engine.infrastructure.writer import (
    EngineWriter,
    WriterStoppedError,
    text_of,
)
from app.domains.content_engine.mcp.caller import as_the_app
from app.domains.replay.application.recorder import replay_context
from app.shared.json_types import JsonObject


class EngineRefusedError(ValueError):
    """The engine refused the request before any writing: the message says why."""


class EngineIncompleteError(RuntimeError):
    """The writer finished without a part for every unit."""


@dataclass(frozen=True)
class Built:
    content_id: str
    summary: str
    #: The content as stored, read back through the server.
    content: JsonObject


async def tool_json(client: Client, name: str, arguments: JsonObject) -> JsonObject:
    """A tool's JSON result; a refusal raises with the tool's reason."""
    result = await client.call_tool(name, arguments)
    if result.is_error:
        raise EngineRefusedError(text_of(result))
    return json.loads(text_of(result))


async def _resource(client: Client, uri: str) -> JsonObject:
    result = await client.read_resource(uri)
    first = result.contents[0]
    if not isinstance(first, TextResourceContents):
        raise EngineRefusedError(f"{uri} is not text")
    return json.loads(first.text)


class Engine:
    def __init__(self, server: Callable[[], MCPServer], writer: Callable[[], EngineWriter]) -> None:
        self._server = server
        self._writer = writer

    async def build(
        self,
        *,
        type: str,
        plan_version_id: str,
        content_id: str | None = None,
        feedback: str = "",
    ) -> Built:
        """Write new content of ``type``, or revise ``content_id`` with ``feedback``."""
        opening: JsonObject = {"type": type, "plan_version_id": plan_version_id}
        if content_id is not None:
            opening["content_id"] = content_id
        with as_the_app():
            async with Client(self._server()) as client:
                # Raised inside the client's task group, a failure would leave as an
                # exception group, so it is kept and raised once the client has closed.
                try:
                    outcome: Built | Exception = await self._run(
                        client, opening, plan_version_id, type, feedback
                    )
                except (EngineRefusedError, EngineIncompleteError, WriterStoppedError) as error:
                    outcome = error
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    async def _run(
        self, client: Client, opening: JsonObject, plan_version_id: str, type: str, feedback: str
    ) -> Built:
        draft = await tool_json(client, "start_draft", opening)
        lesson = await _resource(client, f"lesson://{plan_version_id}")
        with replay_context(
            kind="engine_content",
            correlation_id=draft["draft_id"],
            plan_version_id=plan_version_id,
            content_type=type,
        ):
            summary = await self._writer().write(client, draft, lesson, feedback=feedback)
        content_id = await _submit(client, draft["draft_id"])
        stored = await _resource(client, f"content://{content_id}")
        return Built(content_id, summary, stored["content"])


async def _submit(client: Client, draft_id: str) -> str:
    state = await tool_json(client, "read_draft", {"draft_id": draft_id})
    if state["missing"]:
        raise EngineIncompleteError(f"the writer left units without a part: {state['missing']}")
    submitted = await tool_json(client, "submit_draft", {"draft_id": draft_id})
    return str(submitted["content_id"])
