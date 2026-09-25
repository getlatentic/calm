"""Tools that write a lesson plan from a document, working on the plan like a file.

A writer opens a draft with the document, writes the whole plan or edits one place in it,
and reads back after each change what still stops it being saved. Submitting saves it as a
draft plan version for the teacher to approve in the app.
"""

from __future__ import annotations

from collections.abc import Callable, Coroutine
from typing import Any

from mcp.server import MCPServer
from mcp.server.mcpserver import Context

from app.domains.content_engine.application.plan_importing import PlanImportService
from app.domains.content_engine.mcp.caller import caller, permit_planning
from app.domains.content_engine.mcp.refusals import Sessions, refusing
from app.domains.content_engine.mcp.views import Payload


def plan_draft_item(view: Payload) -> Payload:
    """A plan draft as the content viewer draws a lesson plan."""
    return {
        "content_id": view["draft_id"],
        "type": "lesson-plan",
        "plan_version_id": view.get("plan_version_id"),
        "version": 0,
        "review_status": "ready to submit" if view["ready"] else "has issues",
        "content": view["plan"],
    }


def plan_draft_reader(
    importing: Callable[[], PlanImportService], sessions: Sessions
) -> Callable[[str, Context], Coroutine[Any, Any, Payload]]:
    """How the viewer reads a plan draft: only its writer may see it."""

    async def read(draft_id: str, ctx: Context) -> Payload:
        async with sessions() as db:
            signed_in = await caller(db, ctx.headers)
            view = await refusing(importing().read(db, draft_id=draft_id, by=signed_in.by))
            return plan_draft_item(view.as_json(with_brief=False))

    return read


def add_plan_tools(
    server: MCPServer, importing: Callable[[], PlanImportService], sessions: Sessions
) -> None:

    @server.tool()
    async def start_plan_import(session_id: str, document: str, ctx: Context) -> Payload:
        """Open a lesson plan for a lesson, to be written from a document's text.

        Returns the lesson, its curriculum objectives with their IDs, the rules a plan must
        follow, the JSON Schema of the plan, the document, and the empty plan's issues.
        """
        async with sessions() as db:
            signed_in = await caller(db, ctx.headers)
            await refusing(permit_planning(db, signed_in, session_id))
            view = await refusing(
                importing().start(
                    db,
                    session_id=session_id,
                    source=document,
                    created_by=signed_in.by,
                    author=signed_in.author,
                )
            )
            return view.as_json(with_brief=True)

    @server.tool()
    async def read_plan_draft(draft_id: str, ctx: Context) -> Payload:
        """The plan so far, the document, the rules, and what still stops it being saved."""
        async with sessions() as db:
            signed_in = await caller(db, ctx.headers)
            view = await refusing(importing().read(db, draft_id=draft_id, by=signed_in.by))
            return view.as_json(with_brief=True)

    @server.tool()
    async def write_plan_draft(draft_id: str, plan: Payload, ctx: Context) -> Payload:
        """Replace the whole plan. Returns it with what still stops it being saved."""
        async with sessions() as db:
            signed_in = await caller(db, ctx.headers)
            view = await refusing(
                importing().write(db, draft_id=draft_id, plan=plan, by=signed_in.by)
            )
            return view.as_json(with_brief=False)

    @server.tool()
    async def edit_plan_draft(draft_id: str, path: str, value: Any, ctx: Context) -> Payload:
        """Set one place in the plan, named by a JSON pointer such as /steps/2/content.

        A path ending in /- adds an item to a list. Returns the plan with its issues.
        """
        async with sessions() as db:
            signed_in = await caller(db, ctx.headers)
            view = await refusing(
                importing().edit(db, draft_id=draft_id, path=path, value=value, by=signed_in.by)
            )
            return view.as_json(with_brief=False)

    @server.tool()
    async def submit_plan_draft(draft_id: str, ctx: Context) -> Payload:
        """Save the plan as a draft plan version, for the teacher to approve in the app."""
        async with sessions() as db:
            signed_in = await caller(db, ctx.headers)
            service = importing()
            view = await refusing(service.read(db, draft_id=draft_id, by=signed_in.by))
            await refusing(permit_planning(db, signed_in, view.draft.session_id))
            version_id = await refusing(service.submit(db, draft_id=draft_id, by=signed_in.by))
            return {"plan_version_id": version_id, "status": "draft"}
