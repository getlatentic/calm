"""The content engine over MCP: tools that build a draft part by part, and what they read.

Approval is not here. Only a person approves content, in the app, so nothing an MCP client
does reaches a learner by itself.
"""

from __future__ import annotations

from collections.abc import Callable

from mcp.server import MCPServer
from mcp.server.mcpserver import Context
from mcp.server.mcpserver.exceptions import ResourceError, ToolError
from mcp.server.transport_security import TransportSecuritySettings
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.routing import Route

from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.application.service import ContentService
from app.domains.content_engine.application.drafting import DraftingService
from app.domains.content_engine.application.plan_importing import PlanImportService
from app.domains.content_engine.mcp.caller import Caller, caller, permit
from app.domains.content_engine.mcp.plan_tools import add_plan_tools, plan_draft_reader
from app.domains.content_engine.mcp.refusals import Sessions, refusing
from app.domains.content_engine.mcp.viewer import content_viewer
from app.domains.content_engine.mcp.views import Payload, content_json, type_json

INSTRUCTIONS = """\
Build teaching content of a registered type for one lesson.
1. Read content-types://?engine=mcp for the types the engine builds.
2. start_draft(type, plan_version_id) opens a draft and returns the brief, the units and the
   part schema. Read lesson://{plan_version_id} for what the lesson teaches.
3. Write one part per unit with add_part; each part must match the part schema. Change a
   part with revise_part. read_draft shows what is still missing.
4. submit_draft stores the content for the teacher to review. A teacher approves it in the app.
5. show_content(content_id) shows content; hosts with MCP Apps draw it as a page.

To write a lesson plan from a teacher's document instead:
1. start_plan_import(session_id, document) opens the plan and returns the lesson, its
   curriculum objectives, the rules and the plan's JSON Schema.
2. write_plan_draft writes the whole plan; edit_plan_draft sets one place by JSON pointer.
   Each returns the issues that still stop the plan being saved.
3. submit_plan_draft saves it as a draft plan version once it has no issues.
"""


async def _signed_in(db: AsyncSession, ctx: Context) -> Caller:
    return await caller(db, ctx.headers)


def build_content_mcp(
    *,
    drafting: Callable[[], DraftingService],
    content: Callable[[], ContentService],
    catalogue: Callable[[], ContentCatalogue],
    importing: Callable[[], PlanImportService],
    sessions: Sessions,
) -> MCPServer:
    """The server, over services built per call so each call opens only what it uses."""
    viewer = content_viewer(
        lambda content_id, ctx: _read_content(content, sessions, content_id, ctx, ToolError),
        plan_draft_reader(importing, sessions),
    )
    server = MCPServer("plan-to-tutor-content", instructions=INSTRUCTIONS, extensions=[viewer])
    _add_tools(server, drafting, sessions)
    add_plan_tools(server, importing, sessions)
    _add_resources(
        server, drafting=drafting, content=content, catalogue=catalogue, sessions=sessions
    )
    return server


def http_route(server: MCPServer, path: str) -> Route:
    """The server as one stateless HTTP route that answers in JSON.

    Every tool and resource checks the caller's access code, and the API answers at its
    public hostnames, so the SDK's localhost-only host check is off.
    """
    endpoint = server.streamable_http_app(
        streamable_http_path=path,
        stateless_http=True,
        json_response=True,
        transport_security=TransportSecuritySettings(enable_dns_rebinding_protection=False),
    )
    return Route(path, endpoint, methods=["GET", "POST", "DELETE"])


def _add_tools(
    server: MCPServer, drafting: Callable[[], DraftingService], sessions: Sessions
) -> None:
    @server.tool()
    async def start_draft(
        type: str, plan_version_id: str, ctx: Context, content_id: str | None = None
    ) -> Payload:
        """Open a draft of a content type for a lesson's plan version.

        Pass content_id to revise that content instead: the draft starts with its parts.
        Returns the draft ID, the brief to write to, the units to write one part each for,
        and the JSON Schema every part must match.
        """
        async with sessions() as db:
            signed_in = await _signed_in(db, ctx)
            await refusing(permit(db, signed_in, "create", plan_version_id=plan_version_id))
            view = await refusing(
                drafting().start(
                    db,
                    type=type,
                    plan_version_id=plan_version_id,
                    created_by=signed_in.by,
                    content_id=content_id,
                )
            )
            return view.as_json()

    async def _put(
        draft_id: str, unit_id: str, part: Payload, ctx: Context, *, replace: bool
    ) -> Payload:
        async with sessions() as db:
            signed_in = await _signed_in(db, ctx)
            await refusing(permit(db, signed_in, "create"))
            stored = await refusing(
                drafting().put(
                    db,
                    draft_id=draft_id,
                    unit_id=unit_id,
                    part=part,
                    replace=replace,
                    by=signed_in.by,
                )
            )
            return {"unit_id": unit_id, "part": stored}

    @server.tool()
    async def add_part(draft_id: str, unit_id: str, part: Payload, ctx: Context) -> Payload:
        """Write the part for one unit of the draft. It must match the draft's part schema."""
        return await _put(draft_id, unit_id, part, ctx, replace=False)

    @server.tool()
    async def revise_part(draft_id: str, unit_id: str, part: Payload, ctx: Context) -> Payload:
        """Replace the part already written for one unit of the draft."""
        return await _put(draft_id, unit_id, part, ctx, replace=True)

    @server.tool()
    async def read_draft(draft_id: str, ctx: Context) -> Payload:
        """The draft: its brief, units, parts written so far, and the units still missing."""
        async with sessions() as db:
            signed_in = await _signed_in(db, ctx)
            await refusing(permit(db, signed_in, "read"))
            view = await refusing(drafting().read(db, draft_id=draft_id, by=signed_in.by))
            return view.as_json()

    @server.tool()
    async def submit_draft(draft_id: str, ctx: Context) -> Payload:
        """Store the finished draft as content, pending the teacher's review in the app."""
        async with sessions() as db:
            signed_in = await _signed_in(db, ctx)
            await refusing(permit(db, signed_in, "create"))
            content_id = await refusing(drafting().submit(db, draft_id=draft_id, by=signed_in.by))
            return {"content_id": content_id, "review_status": "pending"}


def _add_resources(
    server: MCPServer,
    *,
    drafting: Callable[[], DraftingService],
    content: Callable[[], ContentService],
    catalogue: Callable[[], ContentCatalogue],
    sessions: Sessions,
) -> None:
    @server.resource("content-types://{?engine}", mime_type="application/json")
    async def content_types(ctx: Context, engine: str | None = None) -> list[Payload]:
        """Every content type with its current spec; ``?engine=mcp`` lists the engine's."""
        async with sessions() as db:
            await refusing(permit(db, await _signed_in(db, ctx), "read"), ResourceError)
            return [
                type_json(t, spec)
                for t, spec in await catalogue().types(db)
                if engine is None or t.engine.value == engine
            ]

    @server.resource("content-type://{type}", mime_type="application/json")
    async def content_type(type: str, ctx: Context) -> Payload:
        """One content type with its current spec and part schema."""
        async with sessions() as db:
            await refusing(permit(db, await _signed_in(db, ctx), "read"), ResourceError)
            types = catalogue()
            definition = await refusing(types.type(db, type), ResourceError)
            return type_json(definition, await refusing(types.current(db, type), ResourceError))

    @server.resource("lesson://{plan_version_id}", mime_type="application/json")
    async def lesson(plan_version_id: str, ctx: Context) -> Payload:
        """What a writer may read about a lesson: its plan and its approved lesson note."""
        async with sessions() as db:
            signed_in = await _signed_in(db, ctx)
            await refusing(
                permit(db, signed_in, "read", plan_version_id=plan_version_id), ResourceError
            )
            return await refusing(drafting().lesson(db, plan_version_id), ResourceError)

    @server.resource("content://{content_id}", mime_type="application/json")
    async def content_item(content_id: str, ctx: Context) -> Payload:
        """Content and its review status."""
        return await _read_content(content, sessions, content_id, ctx, ResourceError)


async def _read_content(
    content: Callable[[], ContentService],
    sessions: Sessions,
    content_id: str,
    ctx: Context,
    raising: type[Exception],
) -> Payload:
    """One content item, if the caller may read its lesson's content."""
    async with sessions() as db:
        signed_in = await _signed_in(db, ctx)
        service = content()
        record = await refusing(service.record(db, content_id), raising)
        await refusing(
            permit(db, signed_in, "read", plan_version_id=record.plan_version_id), raising
        )
        return content_json(await service.get(db, content_id))
