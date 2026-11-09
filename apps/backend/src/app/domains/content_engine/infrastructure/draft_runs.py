"""The engine runs that wrote a piece of content, and the model calls logged for each."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.domain.draft import DraftStatus
from app.domains.content_engine.infrastructure.models import ContentDraftRecord
from app.domains.replay.models.generation_event import GenerationEvent
from app.shared.time import as_utc


@dataclass(frozen=True)
class DraftRun:
    """One finished draft: the first writing of the content, or one revision of it."""

    #: The id its model calls are logged under.
    correlation_id: str
    started_at: datetime
    ended_at: datetime
    #: How many model calls were logged; none for a run made before logging.
    calls: int
    seconds: float


async def draft_runs(db: AsyncSession, content_id: str) -> list[DraftRun]:
    """The submitted drafts saved as ``content_id``, oldest first."""
    drafts = (
        await db.execute(
            select(ContentDraftRecord)
            .where(ContentDraftRecord.saved_as == content_id)
            .where(ContentDraftRecord.status == DraftStatus.SUBMITTED.value)
            .order_by(ContentDraftRecord.created_at.asc())
        )
    ).scalars()
    found = list(drafts)
    if not found:
        return []
    logged = {
        correlation_id: (calls, milliseconds)
        for correlation_id, calls, milliseconds in await db.execute(
            select(
                GenerationEvent.correlation_id,
                func.count(GenerationEvent.seq),
                func.coalesce(func.sum(GenerationEvent.duration_ms), 0.0),
            )
            .where(GenerationEvent.correlation_id.in_([d.draft_id for d in found]))
            .group_by(GenerationEvent.correlation_id)
        )
    }
    return [
        DraftRun(
            correlation_id=draft.draft_id,
            started_at=as_utc(draft.created_at),
            ended_at=as_utc(draft.updated_at),
            calls=logged.get(draft.draft_id, (0, 0.0))[0],
            seconds=round(float(logged.get(draft.draft_id, (0, 0.0))[1]) / 1000, 1),
        )
        for draft in found
    ]


async def run_parts(db: AsyncSession, correlation_ids: list[str]) -> dict[str, list[object]]:
    """The parts of each logged model call of the runs, call by call in the order they were made."""
    steps: dict[str, list[object]] = {correlation_id: [] for correlation_id in correlation_ids}
    rows = await db.execute(
        select(GenerationEvent.correlation_id, GenerationEvent.response)
        .where(GenerationEvent.correlation_id.in_(correlation_ids))
        .order_by(GenerationEvent.seq.asc())
    )
    for correlation_id, response in rows:
        steps[str(correlation_id)].append(response.get("parts") if response else None)
    return steps
