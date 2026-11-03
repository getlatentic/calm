"""A slide deck as a file an MCP client can take: a resource of its bytes, and a download link.

A client that reads binary resources reads ``content://{content_id}/slides.pptx``. One that
passes only tools to its model, or cannot save a resource as a file, asks ``get_slide_deck_link``
for a link its user opens in a browser.
"""

from __future__ import annotations

import time
from collections.abc import Awaitable, Callable, Mapping
from dataclasses import dataclass

from mcp.server import MCPServer
from mcp.server.mcpserver import Context
from mcp.server.mcpserver.exceptions import ResourceError, ToolError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.application.records import ContentRecord
from app.domains.content.application.service import ContentService
from app.domains.content.domain.types import SLIDE_DECK_TYPE
from app.domains.content_engine.mcp.caller import caller, permit
from app.domains.content_engine.mcp.refusals import Sessions, refusing
from app.domains.content_engine.mcp.views import Payload

PPTX = "application/vnd.openxmlformats-officedocument.presentationml.presentation"
#: Where the API answers on a public host: the web server serves it under this path.
PUBLIC_API_PATH = "/api"
LINK_PATH = "/content/slide-decks/{content_id}.pptx"
_LOCAL_HOSTS = ("localhost", "127.0.0.1", "[::1]")


@dataclass(frozen=True)
class DeckFiles:
    """What the server needs to hand a deck out as a file."""

    #: The deck's PowerPoint bytes.
    build: Callable[[AsyncSession, str], Awaitable[bytes]]
    #: When a link to the deck ends, and its signature; none where links are not set up.
    issue: Callable[[str, float], tuple[int, str] | None]
    #: How long a link lasts, for the message that hands it out.
    lifetime_minutes: int


def _header(headers: Mapping[str, str] | None, name: str) -> str:
    return next((v for k, v in (headers or {}).items() if k.lower() == name), "")


def _origin(headers: Mapping[str, str] | None) -> str:
    host = _header(headers, "x-forwarded-host") or _header(headers, "host")
    local = host.startswith(_LOCAL_HOSTS)
    scheme = _header(headers, "x-forwarded-proto") or ("http" if local else "https")
    return f"{scheme}://{host}"


def _link(headers: Mapping[str, str] | None, content_id: str, issued: tuple[int, str]) -> str:
    expires, signature = issued
    prefix = "" if _header(headers, "host").startswith(_LOCAL_HOSTS) else PUBLIC_API_PATH
    path = LINK_PATH.format(content_id=content_id)
    return f"{_origin(headers)}{prefix}{path}?expires={expires}&signature={signature}"


def download_of(
    headers: Mapping[str, str] | None, content_id: str, files: DeckFiles | None
) -> dict[str, str | int]:
    """How to take a saved deck as a file: its resource and a fresh link, where links are set up."""
    if files is None:
        return {}
    taken: dict[str, str | int] = {"resource": f"content://{content_id}/slides.pptx"}
    if (issued := files.issue(content_id, time.time())) is not None:
        taken |= {
            "url": _link(headers, content_id, issued),
            "expires_in_minutes": files.lifetime_minutes,
        }
    return taken


async def _may_read(
    db: AsyncSession,
    content: Callable[[], ContentService],
    content_id: str,
    ctx: Context,
    raising: type[Exception],
) -> ContentRecord:
    signed_in = await caller(db, ctx.headers)
    record = await refusing(content().record(db, content_id), raising)
    await refusing(permit(db, signed_in, "read", plan_version_id=record.plan_version_id), raising)
    return record


def add_slide_deck_file(
    server: MCPServer,
    content: Callable[[], ContentService],
    sessions: Sessions,
    files: DeckFiles,
) -> None:
    @server.resource("content://{content_id}/slides.pptx", mime_type=PPTX, name="slide_deck_file")
    async def slides_file(content_id: str, ctx: Context) -> bytes:
        """The PowerPoint file of a slide deck, if the caller may read its lesson's content."""
        async with sessions() as db:
            await _may_read(db, content, content_id, ctx, ResourceError)
            return await refusing(files.build(db, content_id), ResourceError)

    @server.tool()
    async def get_slide_deck_link(content_id: str, ctx: Context) -> Payload:
        """A link that downloads a slide deck as a PowerPoint file, for a person to open.

        The link works without signing in and ends after a few minutes: give it to the
        teacher at once. Ask again for a new one.
        """
        async with sessions() as db:
            record = await _may_read(db, content, content_id, ctx, ToolError)
        if record.type != SLIDE_DECK_TYPE:
            raise ToolError(f"{content_id} is {record.type} content, not a slide deck")
        issued = files.issue(content_id, time.time())
        if issued is None:
            raise ToolError("download links are not set up on this server")
        return {
            "url": _link(ctx.headers, content_id, issued),
            "expires_in_minutes": files.lifetime_minutes,
        }
