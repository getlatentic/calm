"""The tool of the app's MCP server that has a second reader check a draft's parts.

The reader is the one the engine runs on each part before it saves a draft, so a writer that
works through its own tools gets the same check as one the engine drives.
"""

from __future__ import annotations

from collections.abc import Callable

from calm.engine.drafting.service import DraftingService
from calm.engine.loop import Checker, error_lines, errors_by_part
from calm.generation_log import log_context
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
        """Checks the draft against the brief and lists the errors.

        First come the faults the material's own checks find, the ones submit_draft refuses; while
        any stand, they are all that comes back. Once there are none, a second reader works every
        calculation and example again and reads each part against the brief's requirements. An
        empty list means neither found any. Correct each error with revise_part, then call this
        again. submit_draft is refused until this has read the draft as it stands.
        """
        async with sessions() as db:
            signed_in = await caller(db, ctx.headers)
            view, lesson = await lesson_of_draft(db, drafting, signed_in, draft_id)
        # Each of these faults changes a part again, so a model reading of it now is wasted.
        if view.issues:
            return {"errors": [*view.issues]}
        parts = view.draft.parts
        # A part read before and not changed since keeps its verdict: each reading is a model run.
        kept = readings.unchanged(draft_id, parts)
        with log_context(kind="engine_check", correlation_id=draft_id):
            fresh = await errors_by_part(checker(), view.as_json(), lesson, skip=kept)
        found = {unit_id: [*kept.get(unit_id, ()), *fresh.get(unit_id, ())] for unit_id in parts}
        readings.record(draft_id, parts, found)
        return {"errors": error_lines(found)}
