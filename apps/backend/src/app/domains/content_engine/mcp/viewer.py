"""An MCP App that shows content in the host: a tool bound to a ``ui://`` page.

A host without MCP Apps still gets the content as JSON text from the same tool.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from mcp.server.apps import Apps, ResourceCsp
from mcp.server.mcpserver import Context

from app.domains.content_engine.mcp.app_pages import app_page
from app.domains.content_engine.mcp.views import Payload

VIEWER_URI = "ui://content/viewer.html"

_VIEWER_HTML = app_page("viewer.html", ("<!--conversation-->", "viewer_conversation.js"))

#: Reads one item as the caller may see it: content, or a draft.
Read = Callable[[str, Context], Awaitable[Payload]]
#: Reads one version of an item, or the newest when none is given.
ReadVersion = Callable[[str, int | None, Context], Awaitable[Payload]]


def add_content_viewer(apps: Apps, read_content: ReadVersion, read_draft: Read) -> None:
    """Add ``show_content`` and ``show_draft``, bound to the viewer page."""

    @apps.tool(resource_uri=VIEWER_URI, name="show_content", title="Show content")
    async def show_content(content_id: str, ctx: Context, version: int | None = None) -> Payload:
        """Show content and its review status; hosts with MCP Apps draw it as a page.

        Without a version the newest is shown; give one to show that version of the content.
        """
        return await read_content(content_id, version, ctx)

    @apps.tool(resource_uri=VIEWER_URI, name="show_draft", title="Show draft")
    async def show_draft(draft_id: str, ctx: Context) -> Payload:
        """Show a draft as it would save so far; hosts with MCP Apps draw it as its type."""
        return await read_draft(draft_id, ctx)

    apps.add_html_resource(
        VIEWER_URI,
        _VIEWER_HTML,
        name="content-viewer",
        title="Content",
        description="Content drawn for its type, with its version and review status.",
        # KaTeX draws the maths; without it the page shows the TeX as text.
        csp=ResourceCsp(resource_domains=["https://cdn.jsdelivr.net"]),
    )
