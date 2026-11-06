"""The check tools of the app's MCP server: a plugin lists one to have its type's drafts checked.

Each takes the ID of a draft and answers ``{"faults": [...]}``: what the rule of its type finds in
the draft as it is stored. The app calls them as itself; any other caller reads only its own drafts.
"""

from __future__ import annotations

from mcp.server import MCPServer
from mcp.server.mcpserver import Context

from app.domains.content_engine.application.draft_review import DraftReview
from app.domains.content_engine.mcp.caller import caller
from app.domains.content_engine.mcp.refusals import Sessions, refusing
from app.domains.content_engine.mcp.views import Payload


def add_check_tools(server: MCPServer, review: DraftReview, sessions: Sessions) -> None:
    for tool in review.tools:
        _add(server, review, sessions, tool)


def _add(server: MCPServer, review: DraftReview, sessions: Sessions, tool: str) -> None:
    @server.tool(
        name=tool,
        description=(
            "The faults of a draft as it is stored, found by the rules of its type; an empty "
            "list means it passes. Reads only your own drafts."
        ),
    )
    async def check(draft_id: str, ctx: Context) -> Payload:
        async with sessions() as db:
            signed_in = await caller(db, ctx.headers)
            only_by = signed_in.by if signed_in.actor is not None else None
            faults = await refusing(
                review.faults(db, tool=tool, draft_id=draft_id, only_by=only_by)
            )
        return {"faults": faults}
