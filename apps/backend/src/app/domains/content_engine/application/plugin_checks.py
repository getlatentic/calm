"""What a plugin's check tools find in a draft, asked when the draft is looked over."""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.mcp_refs import McpServerRef
from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content_engine.application.content_destination import Check
from app.domains.content_engine.domain.draft import Draft
from app.shared.json_types import JsonObject

#: Calls one check tool of a server with its arguments; returns the faults it answers.
ToolCaller = Callable[[McpServerRef, str, JsonObject], Awaitable[list[str]]]


def plugin_tool_check(catalogue: ContentCatalogue, call: ToolCaller) -> Check:
    """A check that calls every check tool the draft's spec lists, each with the draft's ID.

    A tool answers ``{"faults": [...]}``: what its rules find in the draft as it is stored. The
    server it belongs to is the one the plugin's ``mcp.json`` links to. A spec that lists no
    check tool has no faults.
    """

    async def check(db: AsyncSession, draft: Draft) -> list[str]:
        spec = await catalogue.revision(db, draft.type, draft.spec_revision)
        return [
            fault
            for ref in spec.mcp
            for tool in ref.checks
            for fault in await call(ref, tool, {"draft_id": draft.draft_id})
        ]

    return check
