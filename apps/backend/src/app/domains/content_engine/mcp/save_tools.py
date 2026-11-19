"""The tools of the app's MCP server that store a finished draft: one for each kind it keeps.

A plugin names one under ``saves``. Only the app calls them, after the draft's checks pass: a
writer submits its draft with ``submit_draft``, which checks it and then saves it.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from calm.json_types import JsonObject
from mcp.server import MCPServer
from mcp.server.mcpserver import Context
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.application.save_tools import SaveTools
from app.domains.content_engine.mcp.caller import PermissionRefusedError, caller
from app.domains.content_engine.mcp.refusals import Sessions, refusing
from app.domains.content_engine.mcp.views import Payload


@dataclass(frozen=True)
class SaveToolSet:
    """The saving tools a plugin can name, and their work over one session."""

    names: tuple[str, ...]
    over: Callable[[AsyncSession], SaveTools]


def add_save_tools(server: MCPServer, tools: SaveToolSet, sessions: Sessions) -> None:
    for tool in tools.names:
        _add_save(server, tools.over, sessions, tool)


async def _refuse_all_but_the_app(sessions: Sessions, ctx: Context) -> None:
    async with sessions() as db:
        signed_in = await caller(db, ctx.headers)
    if signed_in.actor is not None:
        raise PermissionRefusedError("only the app saves a draft: submit it with submit_draft")


def _add_save(
    server: MCPServer, tools: Callable[[AsyncSession], SaveTools], sessions: Sessions, tool: str
) -> None:
    @server.tool(
        name=tool,
        description=(
            "Store a finished draft where the app keeps its kind, recording the generator that "
            "wrote it; with preview, answer what it would store. Called by the app only."
        ),
    )
    async def save(
        draft_id: str, ctx: Context, generator: JsonObject | None = None, preview: bool = False
    ) -> Payload:
        await refusing(_refuse_all_but_the_app(sessions, ctx))
        async with sessions() as db:
            if preview:
                return {"preview": await refusing(tools(db).preview(tool=tool, draft_id=draft_id))}
            saved = await refusing(
                tools(db).save(tool=tool, draft_id=draft_id, generator=generator or {})
            )
        return {"saved_as": saved}
