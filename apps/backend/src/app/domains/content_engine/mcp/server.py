"""The content engine over MCP: tools that write a draft part by part, and what they read.

Every type is drafted with the same tools. Starting and submitting a draft checks the caller
may make content for its lesson; the other tools work only on the caller's own drafts.
Approval is not here. Only a person approves content, in the app, so nothing an MCP client
does reaches a learner by itself.
"""

from __future__ import annotations

from collections.abc import AsyncGenerator, Awaitable, Callable
from contextlib import asynccontextmanager
from dataclasses import replace

from calm.engine.drafting.service import DraftingService, LessonRef
from calm.engine.drafting.view import DraftView
from calm.engine.loop import Checker
from calm.engine.server import AccessRefusedError, Desk, Desks
from calm.engine.server import add_draft_tools as add_core_draft_tools
from calm.specification.specification import ContentSpecification
from calm.versions import VersionHistory
from mcp.server import MCPServer
from mcp.server.apps import Apps
from mcp.server.mcpserver import Context
from mcp.server.mcpserver.exceptions import ResourceError, ToolError
from mcp.server.transport_security import TransportSecuritySettings
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.routing import Route

from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.application.errors import ContentError
from app.domains.content.application.records import ContentItem
from app.domains.content.application.service import ContentService
from app.domains.content_engine.application.comments import CommentDesk
from app.domains.content_engine.files import BUILDERS
from app.domains.content_engine.infrastructure.chat_drafts import open_drafts_of
from app.domains.content_engine.mcp.caller import Caller, caller, left_open, permit, permit_planning
from app.domains.content_engine.mcp.comment_tools import add_comment_tools
from app.domains.content_engine.mcp.content_file import (
    ContentFiles,
    add_content_file,
    download_of,
)
from app.domains.content_engine.mcp.discovery_tools import add_discovery_tools
from app.domains.content_engine.mcp.draft_tools import DraftToolSet, add_draft_tools
from app.domains.content_engine.mcp.file_tools import add_file_tools
from app.domains.content_engine.mcp.readings import Readings
from app.domains.content_engine.mcp.refusals import Sessions, refusing
from app.domains.content_engine.mcp.review_tools import add_review_tools
from app.domains.content_engine.mcp.save_tools import SaveToolSet, add_save_tools
from app.domains.content_engine.mcp.skill_resources import add_skill_resources
from app.domains.content_engine.mcp.todo_tools import add_todo_tools
from app.domains.content_engine.mcp.version_picker import add_version_picker
from app.domains.content_engine.mcp.viewer import add_content_viewer
from app.domains.content_engine.mcp.views import Payload, as_payload, content_json, type_json

#: Why a draft is not started while the chat's turn has one open: one material is finished first,
#: so a lesson note is saved before the slides that follow it are started.
ONE_DRAFT_AT_A_TIME = (
    "draft {draft_id} is still open: put right what check_parts lists, then submit_draft it, before"
    " you start another draft. Make a lesson note before its slides: the slides follow the note."
)

INSTRUCTIONS = """\
Write content of a registered type for one lesson, one part per unit.
1. Read content-types:// for the types and their specs. A type made from a plan version
   takes plan_version_id; a lesson plan is made from its lesson period and takes session_id.
2. start_draft(type, plan_version_id or session_id) opens a draft. Pass source to write from
   a document, such as a teacher's own plan. It returns the brief, the units, the part
   schema for each kind of unit, and lesson_uri: read it, or call read_lesson(draft_id), for
   what the lesson is. list_content_types lists what can be written, and find_lessons(query)
   finds a teacher's lessons by topic, week or class.
3. Write one part per unit with add_part; each part must match its unit's schema. Change a
   part with revise_part. Each returns what is still missing and, once nothing is, the
   issues that stop the draft being saved.
4. submit_draft saves it for the teacher to review. A teacher approves it in the app.
5. show_draft(draft_id) and show_content(content_id) show it; hosts with MCP Apps draw a page.
6. Saved content whose type has a file, such as a slide deck, comes back from submit_draft with
   its download. Read the resource content://{content_id}/file, or call
   get_content_file_link(content_id) for a link the teacher opens to download it.
7. To change saved content, pass content_id to start_draft. When it says the teacher chooses
   a version, call choose_version(content_id); her choice comes back as her next message.
   Start the draft again with that base_version.

A type's spec pins the skills its content is written with, and a draft's brief carries them.
Read skills:// for every skill (skills://?search=working to narrow it), and skill://{slug} for one.
plugin-skills://{type} holds the skill files of the plugin that made a type.
"""


async def _signed_in(db: AsyncSession, ctx: Context) -> Caller:
    return await caller(db, ctx.headers)


def build_content_mcp(
    *,
    drafting: Callable[[AsyncSession], DraftingService],
    content: Callable[[], ContentService],
    catalogue: Callable[[], ContentCatalogue],
    sessions: Sessions,
    comments: CommentDesk | None = None,
    content_files: ContentFiles | None = None,
    tools: DraftToolSet | None = None,
    saves: SaveToolSet | None = None,
    checker: Callable[[], Checker] | None = None,
) -> MCPServer:
    """The server, over services built per call so each call opens only what it uses.

    With ``comments``, a client can comment on content and read the conversation about it.
    With ``content_files``, a client can take content whose type has a file as that file.
    With ``tools``, a plugin can have its type's drafts checked and finished by the tools it lists.
    With ``saves``, a plugin can name the tool that stores its finished drafts.
    With ``checker``, a client can have a second reader check the parts of a draft, and a draft
    is submitted only after the reader has read it.
    """
    apps = Apps()
    add_content_viewer(
        apps,
        lambda content_id, version, ctx: _read_content(
            content, catalogue, sessions, content_id, ctx, ToolError, version
        ),
        lambda draft_id, ctx: _read_draft(drafting, sessions, draft_id, ctx),
    )
    add_version_picker(
        apps, lambda content_id, ctx: _read_versions(content, sessions, content_id, ctx)
    )
    server = MCPServer("plan-to-tutor-content", instructions=INSTRUCTIONS, extensions=[apps])
    readings = Readings() if checker is not None else None
    add_core_draft_tools(server, _desks(drafting, content, sessions, content_files, readings))
    _add_resources(
        server, drafting=drafting, content=content, catalogue=catalogue, sessions=sessions
    )
    add_skill_resources(server, catalogue, sessions)
    add_discovery_tools(server, drafting, catalogue, sessions)
    if comments is not None:
        add_comment_tools(server, content, comments, sessions)
    if content_files is not None:
        add_content_file(server, content, sessions, content_files)
    add_file_tools(server, content, sessions, BUILDERS)
    add_todo_tools(server, sessions)
    if tools is not None:
        add_draft_tools(server, tools, sessions)
    if saves is not None:
        add_save_tools(server, saves, sessions)
    if checker is not None and readings is not None:
        add_review_tools(server, drafting, checker, sessions, readings)
    return server


def _desks(
    drafting: Callable[[AsyncSession], DraftingService],
    content: Callable[[], ContentService],
    sessions: Sessions,
    content_files: ContentFiles | None,
    readings: Readings | None,
) -> Desks:
    """Each call's desk: a session, the caller it signs in, and what that caller may do."""

    @asynccontextmanager
    async def desk(ctx: Context) -> AsyncGenerator[Desk]:
        async with sessions() as db:
            signed_in = await _signed_in(db, ctx)

            async def may_make(lesson: LessonRef) -> None:
                await _permit_lesson(db, signed_in, lesson)

            async def may_read(plan_version_id: str) -> None:
                await permit(db, signed_in, "read", plan_version_id=plan_version_id)

            async def may_plan(session_id: str) -> None:
                await permit_planning(db, signed_in, session_id)

            async def on_saved(saved_as: str) -> Payload:
                made = await content().find_record(db, saved_as)
                if content_files is not None and made and await content_files.offers(db, made):
                    return {"download": download_of(ctx.headers, saved_as, content_files)}
                return {}

            yield Desk(
                drafting(db),
                signed_in.by,
                signed_in.author,
                may_make,
                may_read,
                may_plan,
                on_saved,
                signed_in.chat_id,
                signed_in.chosen,
                signed_in.lesson_id,
                _unread_parts_refused(readings),
                _second_draft_refused(db, signed_in.chat_id),
            )

    return desk


def _unread_parts_refused(readings: Readings | None) -> Callable[[DraftView], Awaitable[None]]:
    """Refuses a submit while the draft has parts the writer has not read back."""

    async def before_submit(view: DraftView) -> None:
        if readings is None:
            return
        refusal = readings.refusal(view.draft.draft_id, view.draft.parts)
        if refusal is not None:
            raise AccessRefusedError(refusal)

    return before_submit


def _second_draft_refused(db: AsyncSession, chat_id: str | None) -> Callable[[], Awaitable[None]]:
    """Refuses a new draft while this turn of the chat has one open and not yet submitted."""

    async def before_start() -> None:
        if chat_id is None:
            return
        held = left_open(chat_id)
        started = [d for d in await open_drafts_of(db, chat_id) if d not in held]
        if started:
            raise AccessRefusedError(ONE_DRAFT_AT_A_TIME.format(draft_id=started[0]))

    return before_start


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


async def _permit_lesson(db: AsyncSession, signed_in: Caller, lesson: LessonRef) -> None:
    """Refuse a lesson the caller may not make content for."""
    if lesson.session_id is not None:
        await permit_planning(db, signed_in, lesson.session_id)
    else:
        await permit(db, signed_in, "create", plan_version_id=lesson.plan_version_id)


def _add_resources(
    server: MCPServer,
    *,
    drafting: Callable[[AsyncSession], DraftingService],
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
                as_payload(type_json(t, spec))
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
            spec = await refusing(types.current(db, type), ResourceError)
            return as_payload(type_json(definition, spec))

    @server.resource("content://{content_id}", mime_type="application/json")
    async def content_item(content_id: str, ctx: Context) -> Payload:
        """Content and its review status."""
        return await _read_content(content, catalogue, sessions, content_id, ctx, ResourceError)


async def _built_with(
    catalogue: ContentCatalogue, db: AsyncSession, item: ContentItem
) -> ContentSpecification | None:
    """The spec revision an engine item was built with; none for content with no sections."""
    given = item.record.provenance.get("specification")
    revision = given.get("revision") if isinstance(given, dict) else None
    if not isinstance(revision, int) or "sections" not in item.content:
        return None
    try:
        return await catalogue.revision(db, item.record.type, revision)
    except ContentError:
        return None


async def _read_content(
    content: Callable[[], ContentService],
    catalogue: Callable[[], ContentCatalogue],
    sessions: Sessions,
    content_id: str,
    ctx: Context,
    raising: type[Exception],
    version: int | None = None,
) -> Payload:
    """One content item, if the caller may read its lesson's content.

    ``version`` reads that version, where the content's body is its stored manifest; otherwise,
    or when the content keeps its body elsewhere, the newest version is read.
    """
    async with sessions() as db:
        signed_in = await _signed_in(db, ctx)
        service = content()
        record = await refusing(service.record(db, content_id), raising)
        await refusing(
            permit(db, signed_in, "read", plan_version_id=record.plan_version_id), raising
        )
        item = await service.get(db, content_id)
        if version is not None and version != record.version:
            item = await _at_version(service, db, item, version, raising)
        return as_payload(content_json(item, await _built_with(catalogue(), db, item)))


async def _read_versions(
    content: Callable[[], ContentService], sessions: Sessions, content_id: str, ctx: Context
) -> tuple[str, VersionHistory]:
    """An item's type and versions, if the caller may read its lesson's content."""
    async with sessions() as db:
        signed_in = await _signed_in(db, ctx)
        service = content()
        record = await refusing(service.record(db, content_id), ToolError)
        await refusing(
            permit(db, signed_in, "read", plan_version_id=record.plan_version_id), ToolError
        )
        return record.type, await refusing(service.history(db, content_id), ToolError)


async def _at_version(
    service: ContentService,
    db: AsyncSession,
    item: ContentItem,
    version: int,
    raising: type[Exception],
) -> ContentItem:
    """The item as it was at ``version``; unchanged when its body is not its stored manifest."""
    record = item.record
    if item.content != record.manifest:
        return item
    body = await refusing(service.version_body(db, record.content_id, version), raising)
    approved = record.approved_version
    if approved is None and record.review_status == "approved":
        approved = record.version
    status = "approved" if version == approved else "pending"
    return ContentItem(record=replace(record, version=version, review_status=status), content=body)


async def _read_draft(
    drafting: Callable[[AsyncSession], DraftingService],
    sessions: Sessions,
    draft_id: str,
    ctx: Context,
) -> Payload:
    """A draft as the viewer draws its type, as it would save so far; only its writer sees it."""
    async with sessions() as db:
        signed_in = await _signed_in(db, ctx)
        preview = await refusing(drafting(db).preview(draft_id=draft_id, by=signed_in.by))
        return {
            "content_id": preview.draft.draft_id,
            "type": preview.draft.type,
            "plan_version_id": preview.draft.plan_version_id,
            "version": None,
            "review_status": preview.status(),
            "content": preview.content,
        }
