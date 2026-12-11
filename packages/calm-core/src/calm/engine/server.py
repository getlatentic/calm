"""The draft tools over MCP: open a draft, write it one part per unit, read it, submit it.

Every type is drafted with the same tools. Each call opens a desk: the drafting service it
works through, who is calling, and what they may do. A program with no users opens one desk
over drafts in memory; the app opens one per call, over its database, for the caller it signs in.
"""

from __future__ import annotations

import json
from collections.abc import Awaitable, Callable
from contextlib import AbstractAsyncContextManager
from dataclasses import dataclass, field
from typing import TypeVar

from mcp.server import MCPServer
from mcp.server.mcpserver import Context
from mcp.server.mcpserver.exceptions import ResourceError, ToolError

from calm.drafts.draft import DraftError
from calm.engine.drafting.ports import ContentReader
from calm.engine.drafting.service import DraftingService, LessonRef
from calm.engine.drafting.view import DraftView
from calm.json_types import JsonObject

T = TypeVar("T")

#: JSON as an MCP client's schema shows it: a plain object. ``JsonObject`` is recursive,
#: and a self-referencing schema sends DSPy's ``$ref`` resolver into endless recursion.
Payload = dict[str, object]


class AccessRefusedError(Exception):
    """The caller may not do what they asked; the message says what."""


async def _allowed(_: object) -> None:
    return None


async def _allowed_now() -> None:
    return None


async def _nothing_more(_: str) -> Payload:
    return {}


@dataclass(frozen=True)
class Desk:
    """What one tool call works with: the service, who calls, and what they may do."""

    drafting: DraftingService
    #: Who a draft is recorded as started by; only they work on it.
    by: str
    #: The teacher whose work this is, recorded as the author of what it saves.
    author: str | None = None
    #: Refuses, with ``AccessRefusedError``, a lesson the caller may not make content for.
    may_make: Callable[[LessonRef], Awaitable[None]] = _allowed
    #: Refuses a plan version whose lesson the caller may not read.
    may_read: Callable[[str], Awaitable[None]] = _allowed
    #: Refuses a lesson period the caller may not plan.
    may_plan: Callable[[str], Awaitable[None]] = _allowed
    #: What a submit answers besides what the draft was saved as, such as a download link.
    on_saved: Callable[[str], Awaitable[Payload]] = field(default=_nothing_more)
    #: The chat the call is made in, recorded on the version a draft saves.
    chat_id: str | None = None
    #: The ``(content_id, version)`` pairs the teacher chose for this message. When set, a
    #: ``base_version`` the agent passes counts only if it is one of them, so the agent cannot
    #: pick which version to change for her; none leaves ``base_version`` unrestricted.
    chosen: frozenset[tuple[str, int]] | None = None
    #: The lesson a chat is about: a draft started with no lesson named is for this one.
    chat_lesson: str | None = None
    #: Refuses, with ``AccessRefusedError``, a submit the caller is not yet to make.
    before_submit: Callable[[DraftView], Awaitable[None]] = _allowed
    #: Refuses, with ``AccessRefusedError``, a draft the caller is not yet to start.
    before_start: Callable[[], Awaitable[None]] = _allowed_now

    def base_of(self, content_id: str | None, asked: int | None) -> int | None:
        """The version a draft is based on: the one asked for, unless it was not the teacher's."""
        if self.chosen is None or asked is None or (content_id, asked) in self.chosen:
            return asked
        return None


#: Opens the desk of one call, given the call's MCP context.
Desks = Callable[[Context], AbstractAsyncContextManager[Desk]]


def as_payload(value: JsonObject) -> Payload:
    """JSON built here, as the plain object an MCP tool returns."""
    return {**value}


async def refusing(call: Awaitable[T], raising: type[Exception] = ToolError) -> T:
    """Turn a refusal into an error the client reads: a tool's, or a resource's."""
    try:
        return await call
    except (DraftError, AccessRefusedError) as error:
        raise raising(str(error)) from error


def a_part(raw: Payload | str) -> Payload:
    """The part a writer sent, as an object: a JSON object written out as text is read as one.

    A model that sends the part as a string would otherwise have its whole call refused before
    this tool runs, with a message that does not say what was wrong.
    """
    if isinstance(raw, dict):
        return raw
    try:
        parsed = json.loads(raw)
    except ValueError as error:
        raise ToolError(
            f"the part is not valid JSON ({error}): send it as a JSON object"
        ) from error
    if not isinstance(parsed, dict):
        raise ToolError("the part is a JSON object of its fields, not a list or a value")
    return parsed


def _lesson_of(view: DraftView) -> LessonRef:
    return LessonRef(view.draft.plan_version_id, view.draft.session_id, view.draft.student_id)


def add_draft_tools(server: MCPServer, desks: Desks) -> None:
    """The tools that open, write, read and submit a draft, and the lesson a writer reads."""
    _add_writing(server, desks)
    _add_reading(server, desks)
    _add_lesson_resources(server, desks)


def _add_writing(server: MCPServer, desks: Desks) -> None:
    @server.tool()
    async def start_draft(
        type: str,
        ctx: Context,
        plan_version_id: str | None = None,
        session_id: str | None = None,
        source: str | None = None,
        content_id: str | None = None,
        student_id: str | None = None,
        generator: str | None = None,
        base_version: int | None = None,
    ) -> Payload:
        """Open a draft of a content type for a lesson.

        Give plan_version_id for a type made from a plan version, or session_id for a lesson
        plan, which is made from its lesson period. In a chat about one lesson, leave both out:
        a lesson plan is made for the lesson, and any other type is made from the lesson's
        current plan, approved or a draft. Pass source to write from a document, and
        content_id to revise that content: the draft starts with its parts. Pass student_id to
        write the content for one learner, from the lesson's plan_version_id; the result then
        names learner_uri, the resource to read the learner from. Pass generator to write with a
        generator that is not the type's default. Pass base_version to revise one version of
        content_id. Without it, a chat carries on from the version it last made, else the
        approved version is revised, or the latest while none is approved; when an approved
        version has newer drafts, call choose_version so the teacher picks, then start the draft
        with base_version. Returns the draft
        ID, the brief, the units to write one part each for, the JSON Schema of each kind of
        unit's part, and lesson_uri, the resource to read the lesson from.
        """
        async with desks(ctx) as desk:
            if plan_version_id is None and session_id is None:
                session_id = desk.chat_lesson
            lesson = LessonRef(plan_version_id, session_id, student_id)
            await refusing(desk.may_make(lesson))
            await refusing(desk.before_start())
            view = await refusing(
                desk.drafting.start(
                    type=type,
                    lesson=lesson,
                    created_by=desk.by,
                    author=desk.author,
                    source=source or "",
                    content_id=content_id,
                    generator=generator,
                    base_version=desk.base_of(content_id, base_version),
                    made_in=desk.chat_id,
                )
            )
            return as_payload(view.as_json())

    async def _put(
        draft_id: str, unit_id: str, part: Payload | str, ctx: Context, *, replace: bool
    ) -> Payload:
        part = a_part(part)
        async with desks(ctx) as desk:
            stored = await refusing(
                desk.drafting.put(
                    draft_id=draft_id, unit_id=unit_id, part=part, replace=replace, by=desk.by
                )
            )
            return as_payload(stored)

    @server.tool()
    async def add_part(draft_id: str, unit_id: str, part: Payload | str, ctx: Context) -> Payload:
        """Write the part for one unit of the draft. It must match its unit's part schema.

        Write each list as a list. Returns the part as stored, with each list shown as its items
        keyed by ID, {"slides": {"#1": {...}, "#2": {...}}}; the units still missing; and, once
        none is, the issues that stop the draft being saved.
        """
        return await _put(draft_id, unit_id, part, ctx, replace=False)

    @server.tool()
    async def revise_part(
        draft_id: str, unit_id: str, part: Payload | str, ctx: Context
    ) -> Payload:
        """Change the part already written for one unit: send only the fields that change.

        Each object you send is merged into the one stored, so {"intro": {"content": "..."}}
        changes the intro's content and keeps the rest of the intro. A list's items are named by
        the IDs the draft shows them with, which stay the same while the draft is open, whatever
        is added or removed: {"slides": {"#3": {"title": "..."}}} changes that slide's title and
        keeps every other slide. An ID is unique in the part, so {"#8": {"point": "..."}} also
        names item #8 wherever it is. Null at an ID removes the item. Items under "+1", "+2" are
        added, whole, after the others, and under "#3+1", "#3+2" right after item #3. A list or
        text you send takes the place of the old one whole, so send a list only to reorder. A
        field set to null is removed. The part that results must still match its unit's part
        schema.
        """
        return await _put(draft_id, unit_id, part, ctx, replace=True)

    @server.tool()
    async def submit_draft(draft_id: str, ctx: Context) -> Payload:
        """Save the finished draft for the teacher to review and approve in the app.

        Saved content that has a file comes back with its download: the resource and a link.
        """
        async with desks(ctx) as desk:
            view = await refusing(desk.drafting.read(draft_id=draft_id, by=desk.by))
            await refusing(desk.may_make(_lesson_of(view)))
            await refusing(desk.before_submit(view))
            saved_as = await refusing(desk.drafting.submit(draft_id=draft_id, by=desk.by))
            saved: Payload = {
                "type": view.draft.type,
                "saved_as": saved_as,
                "review_status": "pending",
            }
            return {**saved, **await desk.on_saved(saved_as)}


def _add_reading(server: MCPServer, desks: Desks) -> None:
    @server.tool()
    async def read_draft(draft_id: str, ctx: Context, fields: list[str] | None = None) -> Payload:
        """The draft: its brief, units, parts so far, what is missing, and its issues.

        Each list in the parts is shown as its items keyed by ID, the IDs revise_part names.

        It is long. Name the ``fields`` you need, such as ["parts", "missing", "issues"], to
        get only those; the draft_id is always there. The fields are brief, units, missing,
        issues, parts, part_schemas and pinned_skills.
        """
        async with desks(ctx) as desk:
            view = await refusing(desk.drafting.read(draft_id=draft_id, by=desk.by))
            whole = as_payload(view.as_json())
            if fields is None:
                return whole
            return {
                name: value for name, value in whole.items() if name == "draft_id" or name in fields
            }

    @server.tool()
    async def locate_text(draft_id: str, text: str, ctx: Context) -> Payload:
        """Find where text the teacher selected is in the draft.

        Returns the unit and the path of each field of a part that holds the text, naming list
        items by their IDs as revise_part does, the line of the field it is on when the field
        has several, and the text around it. Use it when the teacher pointed at text without
        saying where it is, then revise that unit's part. No match means the text is not in any
        part: it may be drawn by the page, such as a heading made from the lesson's own details.
        """
        async with desks(ctx) as desk:
            found = await refusing(desk.drafting.locate(draft_id=draft_id, text=text, by=desk.by))
            return {
                "count": len(found),
                "matches": [
                    {
                        "unit_id": p.unit_id,
                        "path": p.path,
                        **({"line": p.line} if p.line else {}),
                        "context": p.context,
                    }
                    for p in found
                ],
            }


def _add_lesson_resources(server: MCPServer, desks: Desks) -> None:
    @server.resource("lesson://{plan_version_id}", mime_type="application/json")
    async def lesson(plan_version_id: str, ctx: Context) -> Payload:
        """What a writer may read about a lesson: its plan and its approved lesson note."""
        async with desks(ctx) as desk:
            await refusing(desk.may_read(plan_version_id), ResourceError)
            return as_payload(await refusing(desk.drafting.lesson(plan_version_id), ResourceError))

    @server.resource("learner://{draft_id}", mime_type="application/json")
    async def learner(draft_id: str, ctx: Context) -> Payload:
        """The learner a draft is made for: the class note to adapt and the learner's state."""
        async with desks(ctx) as desk:
            return as_payload(
                await refusing(desk.drafting.learner(draft_id=draft_id, by=desk.by), ResourceError)
            )

    @server.resource("lesson-period://{session_id}", mime_type="application/json")
    async def lesson_period(session_id: str, ctx: Context) -> Payload:
        """A lesson period without a plan yet: its subject, topic and curriculum objectives."""
        async with desks(ctx) as desk:
            await refusing(desk.may_plan(session_id), ResourceError)
            return as_payload(
                await refusing(desk.drafting.lesson_period(session_id), ResourceError)
            )


def add_content_resource(server: MCPServer, content: ContentReader) -> None:
    """``content://{content_id}``: saved content, as the engine reads it back.

    For a run whose content is kept by the program itself rather than by the app.
    """

    @server.resource("content://{content_id}", mime_type="application/json")
    async def content_item(content_id: str) -> Payload:
        """Saved content: its type and plan version, and the content as it was saved."""
        stored = await content.get(content_id)
        if stored is None:
            raise ResourceError(f"there is no content {content_id!r}")
        return {
            "content_id": stored.content_id,
            "kind": stored.kind,
            "plan_version_id": stored.plan_version_id,
            "version": None,
            "content": stored.manifest,
        }
