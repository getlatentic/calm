"""``choose_version``: an MCP App where the teacher picks the version of content to change.

It is a standard tool of the server, offered whatever the content's type: any agent calls it
when a change needs a version chosen, and the page sends the choice back as the teacher's
message. A host without MCP Apps gets the versions as JSON text from the same tool.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from calm.versions import VersionHistory, left_out
from mcp.server.apps import Apps
from mcp.server.mcpserver import Context

from app.domains.content_engine.mcp.app_pages import app_page
from app.domains.content_engine.mcp.views import Payload

#: The tool whose page puts the versions to the teacher, for her to choose one.
CHOOSE_VERSION = "choose_version"

PICKER_URI = "ui://content/version-picker.html"

_PICKER_HTML = app_page("version_picker.html")

#: Reads an item's type and versions, as the caller may see them.
ReadVersions = Callable[[str, Context], Awaitable[tuple[str, VersionHistory]]]


def version_choices(content_id: str, type_: str, history: VersionHistory) -> Payload:
    """The versions to choose from, newest first, each with what it was made from."""
    return {
        "content_id": content_id,
        "type": type_,
        "approved": history.approved,
        "versions": [
            {
                "number": version.number,
                "based_on": version.based_on,
                "created_at": version.created_at.isoformat() if version.created_at else None,
                "chat_id": version.chat_id,
                "summary": version.summary,
                "left_out": list(left_out(history.versions, version.number)),
                "approved": version.number == history.approved,
            }
            for version in sorted(history.versions, key=lambda v: v.number, reverse=True)
        ],
    }


def add_version_picker(apps: Apps, read_versions: ReadVersions) -> None:
    """Add ``choose_version``, bound to the picker page."""

    @apps.tool(resource_uri=PICKER_URI, name=CHOOSE_VERSION, title="Choose a version")
    async def choose_version(content_id: str, ctx: Context) -> Payload:
        """Show the versions of content so the teacher picks the one to change.

        Call it when start_draft says the teacher chooses: content with an approved version and
        newer drafts. Her choice comes back as her next message, naming the version; start the
        draft again with that base_version.
        """
        type_, history = await read_versions(content_id, ctx)
        return version_choices(content_id, type_, history)

    apps.add_html_resource(
        PICKER_URI,
        _PICKER_HTML,
        name="version-picker",
        title="Choose a version",
        description="The versions of content, to pick the one a change is made to.",
    )
