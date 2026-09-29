"""A client of the Agent Client Protocol: JSON-RPC 2.0 over an agent's stdin and stdout.

One message per line. The client asks and waits; while it waits, the agent reports its turn
as ``session/update`` notifications and may ask the client things, such as permission to
run a tool. The agent has no file system or terminal of the client's to use.
"""

from __future__ import annotations

import asyncio
import itertools
import json
from collections.abc import AsyncIterator, Callable, Mapping
from contextlib import asynccontextmanager
from dataclasses import dataclass, field
from pathlib import Path

from app.shared.json_types import JsonObject, JsonValue

#: ACP lines carry whole prompts and tool results.
_LINE_LIMIT = 16 * 1024 * 1024
#: How long an agent has to leave once its input is closed.
_EXIT_SECONDS = 10
#: How much of the agent's error output an error quotes.
_ERROR_TAIL = 2000
_NO_SUCH_METHOD = -32601

#: Sees one ``session/update``; returns a notification to send the agent, or nothing.
OnUpdate = Callable[[JsonObject], JsonObject | None]


class AcpError(RuntimeError):
    """The agent ended, or answered a request with an error."""


@dataclass(frozen=True)
class McpServer:
    """An MCP server the agent reaches over streamable HTTP."""

    name: str
    url: str
    headers: Mapping[str, str] = field(default_factory=dict)

    def params(self) -> JsonObject:
        headers: list[JsonValue] = [{"name": k, "value": v} for k, v in self.headers.items()]
        return {"type": "http", "name": self.name, "url": self.url, "headers": headers}


@dataclass
class Turn:
    """What one prompt came to: why it stopped, what the agent said, and its model calls."""

    stop_reason: str = ""
    said: list[str] = field(default_factory=list)
    model_calls: int = 0
    cancelled: bool = False

    @property
    def text(self) -> str:
        return "".join(self.said).strip()


def _update(message: JsonObject) -> JsonObject:
    params = message.get("params")
    update = params.get("update") if isinstance(params, dict) else None
    return update if isinstance(update, dict) else {}


def _allow(params: JsonValue) -> JsonObject:
    """Grants a permission request with the broadest allow it offers; the tools are ours."""
    options = params.get("options") if isinstance(params, dict) else None
    offered = [o for o in options if isinstance(o, dict)] if isinstance(options, list) else []
    for kind in ("allow_always", "allow_once"):
        chosen = next((o for o in offered if o.get("kind") == kind), None)
        if chosen is not None:
            return {"outcome": {"outcome": "selected", "optionId": chosen.get("optionId")}}
    return {"outcome": {"outcome": "cancelled"}}


class AcpAgent:
    """One agent process, spoken to one request at a time."""

    def __init__(self, process: asyncio.subprocess.Process, errors: Path) -> None:
        self._process = process
        self._errors = errors
        self._ids = itertools.count(1)

    async def _send(self, message: JsonObject) -> None:
        assert self._process.stdin is not None
        self._process.stdin.write((json.dumps({"jsonrpc": "2.0", **message}) + "\n").encode())
        await self._process.stdin.drain()

    async def _next(self) -> JsonObject | None:
        """The agent's next message; lines that are not JSON-RPC are the agent's own output."""
        assert self._process.stdout is not None
        while line := await self._process.stdout.readline():
            try:
                message = json.loads(line)
            except json.JSONDecodeError:
                continue
            if isinstance(message, dict):
                return message
        return None

    async def _answer(self, request: JsonObject) -> None:
        if request.get("method") == "session/request_permission":
            await self._send({"id": request["id"], "result": _allow(request.get("params"))})
            return
        error: JsonObject = {"code": _NO_SUCH_METHOD, "message": "not offered by this client"}
        await self._send({"id": request["id"], "error": error})

    async def call(
        self, method: str, params: JsonObject, on_update: OnUpdate | None = None
    ) -> JsonObject:
        """The result of ``method``, showing each ``session/update`` to ``on_update``.

        ``on_update`` may return a notification to send the agent, such as a cancel.
        """
        request_id = next(self._ids)
        await self._send({"id": request_id, "method": method, "params": params})
        while (message := await self._next()) is not None:
            if "method" in message and "id" in message:
                await self._answer(message)
            elif message.get("method") == "session/update":
                reply = on_update(_update(message)) if on_update is not None else None
                if reply is not None:
                    await self._send(reply)
            elif message.get("id") == request_id:
                if "error" in message:
                    raise AcpError(f"{method} failed: {message['error']}")
                result = message.get("result")
                return result if isinstance(result, dict) else {}
        code = await self._process.wait()
        said = self._errors.read_text(encoding="utf-8", errors="replace")[-_ERROR_TAIL:]
        raise AcpError(f"the agent ended during {method} (exit {code}): {said}")

    async def new_session(self, cwd: Path, servers: tuple[McpServer, ...] = ()) -> str:
        mcp: list[JsonValue] = [server.params() for server in servers]
        opened = await self.call("session/new", {"cwd": str(cwd.resolve()), "mcpServers": mcp})
        return str(opened["sessionId"])

    async def prompt(
        self,
        session_id: str,
        text: str,
        *,
        model_calls: int,
        done: Callable[[], bool] = lambda: False,
    ) -> Turn:
        """One prompt's turn, cancelled after ``model_calls`` model calls or once ``done``.

        The agent reports its context use once after each model call, so those reports
        count the calls. ``done`` is asked after every update, such as a tool call's end.
        """
        turn = Turn()
        cancel: JsonObject = {"method": "session/cancel", "params": {"sessionId": session_id}}

        def seen(update: JsonObject) -> JsonObject | None:
            kind = update.get("sessionUpdate")
            content = update.get("content")
            if kind == "agent_message_chunk" and isinstance(content, dict):
                turn.said.append(str(content.get("text", "")))
            elif kind == "usage_update":
                turn.model_calls += 1
            ended = turn.model_calls >= model_calls or done()
            if ended and not turn.cancelled:
                turn.cancelled = True
                return cancel
            return None

        prompt: list[JsonValue] = [{"type": "text", "text": text}]
        message: JsonObject = {"sessionId": session_id, "prompt": prompt}
        result = await self.call("session/prompt", message, seen)
        turn.stop_reason = str(result.get("stopReason", ""))
        return turn


@asynccontextmanager
async def launched(
    argv: tuple[str, ...], *, env: Mapping[str, str], cwd: Path
) -> AsyncIterator[AcpAgent]:
    """An initialised agent, its process closed and waited for when the block ends.

    Its error output goes to a file in ``cwd``, so an error can quote it.
    """
    errors = cwd / "agent.stderr"
    with errors.open("wb") as error_output:
        process = await asyncio.create_subprocess_exec(
            *argv,
            cwd=cwd,
            env=dict(env),
            stdin=asyncio.subprocess.PIPE,
            stdout=asyncio.subprocess.PIPE,
            stderr=error_output,
            limit=_LINE_LIMIT,
        )
    agent = AcpAgent(process, errors)
    try:
        capabilities: JsonObject = {
            "fs": {"readTextFile": False, "writeTextFile": False},
            "terminal": False,
        }
        await agent.call("initialize", {"protocolVersion": 1, "clientCapabilities": capabilities})
        yield agent
    finally:
        if process.stdin is not None:
            process.stdin.close()
        try:
            await asyncio.wait_for(process.wait(), _EXIT_SECONDS)
        except TimeoutError:
            process.kill()
            await process.wait()
