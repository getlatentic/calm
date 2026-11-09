"""Recorded runs that wrote content, for a writer that plays one back."""

from __future__ import annotations

from collections.abc import Callable

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.application.replay_chat import replay_chat
from app.domains.content.application.replay_timeline import ReplayStep
from app.domains.content_engine.domain.draft import DraftStatus
from app.domains.content_engine.infrastructure.draft_runs import DraftRun, draft_runs, run_parts
from app.domains.content_engine.infrastructure.models import ContentDraftRecord
from app.domains.content_engine.infrastructure.replay_writer import Recording
from app.domains.content_engine.infrastructure.tap import AgentChatEvent

#: The agent's own words and tools; the rest of a run's events frame it, and the app adds its own.
_AGENT_EVENTS = frozenset({"agent_text", "thinking", "tool"})


class RunRecordings:
    """The saved drafts of a type whose model calls were logged, newest first."""

    def __init__(self, sessions: Callable[[], AsyncSession]) -> None:
        self._sessions = sessions

    async def find(
        self, type_slug: str, unit_ids: list[str], student_id: str | None
    ) -> Recording | None:
        learner = (
            ContentDraftRecord.student_id == student_id
            if student_id
            else ContentDraftRecord.student_id.is_(None)
        )
        async with self._sessions() as db:
            drafts = (
                await db.execute(
                    select(ContentDraftRecord)
                    .where(ContentDraftRecord.type == type_slug)
                    .where(learner)
                    .where(ContentDraftRecord.status == DraftStatus.SUBMITTED.value)
                    .where(ContentDraftRecord.saved_as.is_not(None))
                    .order_by(ContentDraftRecord.created_at.desc())
                )
            ).scalars()
            for draft in drafts:
                parts = draft.parts or {}
                if not all(isinstance(parts.get(unit), dict) for unit in unit_ids):
                    continue
                events = await _events_of(db, str(draft.saved_as), draft.draft_id)
                if events:
                    return Recording({unit: dict(parts[unit]) for unit in unit_ids}, events)
        return None


async def _events_of(db: AsyncSession, content_id: str, draft_id: str) -> list[AgentChatEvent]:
    """What the agent did in the run that wrote the content first, from its logged model calls."""
    runs = [run for run in await draft_runs(db, content_id) if run.correlation_id == draft_id]
    if not runs or runs[0].calls == 0:
        return []
    run: DraftRun = runs[0]
    parts = await run_parts(db, [run.correlation_id])
    step = ReplayStep("written", run.started_at, "", run)
    return [event for event in replay_chat([step], parts) if event.kind in _AGENT_EVENTS]
