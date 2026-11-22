"""The tool of the app's MCP server that has a second reader check a draft's parts.

The reader is the one the engine runs on each part before it saves a draft, so a writer that
works through its own tools gets the same check as one the engine drives.
"""

from __future__ import annotations

from collections.abc import Callable

from calm.engine.drafting.service import DraftingService
from calm.engine.loop import Checker, second_reading
from mcp.server import MCPServer
from mcp.server.mcpserver import Context
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.mcp.caller import caller
from app.domains.content_engine.mcp.discovery_tools import lesson_of_draft
from app.domains.content_engine.mcp.readings import Readings
from app.domains.content_engine.mcp.refusals import Sessions
from app.domains.content_engine.mcp.views import Payload


def add_review_tools(
    server: MCPServer,
    drafting: Callable[[AsyncSession], DraftingService],
    checker: Callable[[], Checker],
    sessions: Sessions,
    readings: Readings,
) -> None:
    @server.tool()
    async def check_parts(draft_id: str, ctx: Context) -> Payload:
        """A second reader checks each written part against the brief; it lists the errors.

        It works every calculation and example again and reads each part against the brief's
        requirements. An empty list means it found none. Correct each error with revise_part,
        then call this again. submit_draft is refused until this has read the draft as it stands.
        """
        async with sessions() as db:
            signed_in = await caller(db, ctx.headers)
            view, lesson = await lesson_of_draft(db, drafting, signed_in, draft_id)
        errors = await second_reading(checker(), view.as_json(), lesson)
        readings.record(draft_id, view.draft.parts, errors)
        return {"errors": errors}
