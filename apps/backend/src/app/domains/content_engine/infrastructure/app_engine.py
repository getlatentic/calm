"""The engine over the app's own MCP server, which signs in each caller."""

from __future__ import annotations

from collections.abc import Callable

from calm.engine.loop import Checker, Engine, Externals, Writer
from mcp.server import MCPServer

from app.domains.content_engine.mcp.caller import as_the_app


def app_engine(
    server: Callable[[], MCPServer],
    writer: Callable[[], Writer],
    checker: Callable[[], Checker] | None = None,
    externals: Externals | None = None,
) -> Engine:
    """The engine whose every call to ``server`` is made as the app, for the teacher it serves."""
    return Engine(server, writer, checker, externals, acting=as_the_app)
