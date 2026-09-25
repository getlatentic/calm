"""One plan import: open a plan for the lesson, have the writer write it, submit it.

It goes through the MCP server in memory, so the app's writer uses the same tools and checks
an outside client does, and the plan is saved as the requesting teacher's.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass

from mcp import Client
from mcp.server import MCPServer

from app.domains.content_engine.infrastructure.engine import (
    EngineIncompleteError,
    EngineRefusedError,
    tool_json,
)
from app.domains.content_engine.infrastructure.plan_writer import PlanWriter
from app.domains.content_engine.infrastructure.writer import WriterStoppedError
from app.domains.content_engine.mcp.caller import as_the_app
from app.domains.replay.application.recorder import replay_context


@dataclass(frozen=True)
class ImportedPlan:
    plan_version_id: str
    summary: str


class PlanImportEngine:
    def __init__(self, server: Callable[[], MCPServer], writer: Callable[[], PlanWriter]) -> None:
        self._server = server
        self._writer = writer

    async def import_plan(
        self, *, session_id: str, document: str, for_teacher: str | None
    ) -> ImportedPlan:
        """Write the lesson's plan from ``document`` and save it as a draft for the teacher."""
        with as_the_app(for_teacher):
            async with Client(self._server()) as client:
                # Raised inside the client's task group, a failure would leave as an
                # exception group, so it is kept and raised once the client has closed.
                try:
                    outcome: ImportedPlan | Exception = await self._run(
                        client, session_id, document
                    )
                except (EngineRefusedError, EngineIncompleteError, WriterStoppedError) as error:
                    outcome = error
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    async def _run(self, client: Client, session_id: str, document: str) -> ImportedPlan:
        draft = await tool_json(
            client, "start_plan_import", {"session_id": session_id, "document": document}
        )
        with replay_context(
            kind="plan_import", correlation_id=draft["draft_id"], session_id=session_id
        ):
            summary = await self._writer().write(client, draft)
        state = await tool_json(client, "read_plan_draft", {"draft_id": draft["draft_id"]})
        if state["issues"]:
            raise EngineIncompleteError(f"the plan still has issues: {state['issues']}")
        saved = await tool_json(client, "submit_plan_draft", {"draft_id": draft["draft_id"]})
        return ImportedPlan(str(saved["plan_version_id"]), summary)
