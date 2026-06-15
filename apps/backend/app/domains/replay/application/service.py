"""Read side of the replay log: list recorded sessions and replay their events."""

from __future__ import annotations

from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.replay.api.schemas import (
    ReplayEvent,
    ReplaySession,
)
from app.domains.replay.models.generation_event import GenerationEvent


class ReplayApplicationService:
    """Queries the replay log for the presentation replay UI and research export."""

    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def list_sessions(self, *, limit: int = 100) -> list[ReplaySession]:
        """Group recorded events by correlation_id into replayable sessions."""
        stmt = (
            select(
                GenerationEvent.correlation_id,
                func.count(GenerationEvent.id),
                func.min(GenerationEvent.created_at),
                func.max(GenerationEvent.created_at),
                func.coalesce(func.sum(GenerationEvent.duration_ms), 0.0),
            )
            .group_by(GenerationEvent.correlation_id)
            .order_by(func.max(GenerationEvent.created_at).desc())
            .limit(limit)
        )
        rows = (await self._db.execute(stmt)).all()
        # Distinct kinds per session, fetched separately so the aggregate above
        # stays dialect-agnostic — Postgres ``array_agg`` and MySQL
        # ``group_concat`` share no spelling. ``kind`` is a small fixed enum, so
        # the distinct (correlation_id, kind) set is tiny.
        kinds_by_correlation: dict[str | None, set[str]] = {}
        kind_rows = (
            await self._db.execute(
                select(GenerationEvent.correlation_id, GenerationEvent.kind).distinct()
            )
        ).all()
        for cid, kind in kind_rows:
            if kind:
                kinds_by_correlation.setdefault(cid, set()).add(kind)
        return [
            ReplaySession(
                correlation_id=correlation_id,
                event_count=event_count,
                kinds=sorted(kinds_by_correlation.get(correlation_id, set())),
                started_at=started_at,
                ended_at=ended_at,
                total_duration_ms=round(float(total_duration_ms), 1),
            )
            for correlation_id, event_count, started_at, ended_at, total_duration_ms in rows
        ]

    async def list_events(
        self,
        *,
        correlation_id: str | None = None,
        kind: str | None = None,
        limit: int = 500,
    ) -> list[ReplayEvent]:
        """Return recorded events in replay order (seq ascending)."""
        stmt = select(GenerationEvent).order_by(GenerationEvent.seq.asc()).limit(limit)
        if correlation_id is not None:
            stmt = stmt.where(GenerationEvent.correlation_id == correlation_id)
        if kind is not None:
            stmt = stmt.where(GenerationEvent.kind == kind)
        rows = (await self._db.execute(stmt)).scalars().all()
        return [ReplayEvent.from_model(row) for row in rows]

    async def list_for_experiment(
        self,
        *,
        experiment_id: str,
        plan_version_id: str | None = None,
        session_id: str | None = None,
    ) -> list[ReplayEvent]:
        """All recorded events in an experiment's universe (seq ascending).

        An experiment's own condition generations are tagged with ``experiment_id``;
        its diagnostic + base-pack generations carry the shared ``plan_version_id``;
        and the lesson-plan generation is keyed by ``session_id`` (it predates the
        plan version). Matching all three stitches the full pipeline into one story.
        """
        # ``as_string()`` is the dialect-agnostic JSON-scalar accessor (Postgres
        # ``->>`` / MySQL ``JSON_UNQUOTE(JSON_EXTRACT(...))``); ``.astext`` is
        # Postgres-JSONB-only.
        match: list = [GenerationEvent.context["experiment_id"].as_string() == experiment_id]
        if plan_version_id:
            match.append(GenerationEvent.context["plan_version_id"].as_string() == plan_version_id)
        if session_id:
            match.append(GenerationEvent.context["session_id"].as_string() == session_id)
            match.append(GenerationEvent.correlation_id == session_id)
        stmt = select(GenerationEvent).where(or_(*match)).order_by(GenerationEvent.seq.asc())
        rows = (await self._db.execute(stmt)).scalars().all()
        return [ReplayEvent.from_model(row) for row in rows]
