"""An MCP App that shows content in the host: a tool bound to a ``ui://`` page.

A host without MCP Apps still gets the content as JSON text from the same tool.
"""

from __future__ import annotations

from collections.abc import Callable, Coroutine
from pathlib import Path
from typing import Any

from mcp.server.apps import Apps, ResourceCsp
from mcp.server.mcpserver import Context

from app.domains.content_engine.mcp.views import Payload

VIEWER_URI = "ui://content/viewer.html"
_VIEWER_HTML = Path(__file__).with_name("viewer.html").read_text(encoding="utf-8")

#: Reads one item as the caller may see it: content, or a plan draft.
Read = Callable[[str, Context], Coroutine[Any, Any, Payload]]


def content_viewer(read_content: Read, read_plan_draft: Read) -> Apps:
    apps = Apps()

    @apps.tool(resource_uri=VIEWER_URI, name="show_content", title="Show content")
    async def show_content(content_id: str, ctx: Context) -> Payload:
        """Show content and its review status; hosts with MCP Apps draw it as a page."""
        return await read_content(content_id, ctx)

    @apps.tool(resource_uri=VIEWER_URI, name="show_plan_draft", title="Show plan draft")
    async def show_plan_draft(draft_id: str, ctx: Context) -> Payload:
        """Show a lesson plan being written; hosts with MCP Apps draw it as the plan."""
        return await read_plan_draft(draft_id, ctx)

    apps.add_html_resource(
        VIEWER_URI,
        _VIEWER_HTML,
        name="content-viewer",
        title="Content",
        description="Content drawn for its type, with its version and review status.",
        # KaTeX draws the maths; without it the page shows the TeX as text.
        csp=ResourceCsp(resource_domains=["https://cdn.jsdelivr.net"]),
    )
    return apps
