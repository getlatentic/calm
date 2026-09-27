"""The writer's draft tools over HTTP, for a harness that runs in a process of its own.

A draft belongs to whoever started it, and the engine starts it as the app. So a harness in
another process cannot open the engine's server as itself; it reaches the writer's tools
through this relay, which forwards each call through the engine's own client and so calls
as the app. It listens on localhost only, and answers only a caller with its bearer token.
"""

from __future__ import annotations

import asyncio
import contextvars
import hmac
import secrets
import socket
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from dataclasses import dataclass

import uvicorn
from mcp import Client
from mcp.server import Server, ServerRequestContext
from mcp.types import (
    CallToolRequestParams,
    CallToolResult,
    ListToolsResult,
    PaginatedRequestParams,
    TextContent,
)
from starlette.responses import PlainTextResponse
from starlette.types import ASGIApp, Receive, Scope, Send


@dataclass(frozen=True)
class Relay:
    url: str
    token: str

    def headers(self) -> dict[str, str]:
        return {"Authorization": f"Bearer {self.token}"}


def relay_server(client: Client, names: frozenset[str]) -> Server:
    """A server offering only the named tools of ``client``'s, each call forwarded to it.

    The in-memory server reads who is calling from the caller's context, and a request
    arrives on a task of the HTTP server's, so each call is made in the context the relay
    was opened in: the engine's, which calls as the app.
    """
    opened_in = contextvars.copy_context()

    async def list_tools(
        ctx: ServerRequestContext, params: PaginatedRequestParams | None
    ) -> ListToolsResult:
        listed = await opened_in.run(asyncio.ensure_future, client.list_tools())
        return ListToolsResult(tools=[tool for tool in listed.tools if tool.name in names])

    async def call_tool(ctx: ServerRequestContext, params: CallToolRequestParams) -> CallToolResult:
        if params.name not in names:
            refusal = TextContent(type="text", text=f"there is no tool {params.name}")
            return CallToolResult(content=[refusal], is_error=True)
        call = client.call_tool(params.name, params.arguments or {})
        return await opened_in.run(asyncio.ensure_future, call)

    return Server("content-engine", on_list_tools=list_tools, on_call_tool=call_tool)


class BearerOnly:
    """Refuses every HTTP request that does not carry the token."""

    def __init__(self, app: ASGIApp, token: str) -> None:
        self._app = app
        self._expected = f"Bearer {token}".encode()

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        sent = dict(scope.get("headers") or []).get(b"authorization", b"")
        if scope["type"] == "http" and not hmac.compare_digest(sent, self._expected):
            await PlainTextResponse("unauthorised", status_code=401)(scope, receive, send)
            return
        await self._app(scope, receive, send)


@asynccontextmanager
async def relayed(client: Client, names: frozenset[str]) -> AsyncIterator[Relay]:
    """The relay, served on a free local port for the length of the block."""
    token = secrets.token_urlsafe(32)
    app = relay_server(client, names).streamable_http_app(stateless_http=True, json_response=True)
    listening = socket.socket()
    listening.bind(("127.0.0.1", 0))
    server = uvicorn.Server(uvicorn.Config(BearerOnly(app, token), log_level="warning"))
    serving = asyncio.create_task(server.serve(sockets=[listening]))
    while not server.started and not serving.done():
        await asyncio.sleep(0.01)
    try:
        yield Relay(f"http://127.0.0.1:{listening.getsockname()[1]}/mcp", token)
    finally:
        server.should_exit = True
        await serving
