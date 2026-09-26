"""Replay log routes: list replayable sessions and stream their recorded events."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.replay.api.schemas import ReplayEvent, ReplaySession
from app.domains.replay.application.service import ReplayApplicationService

router = APIRouter(prefix="/replay", tags=["replay"])


@router.get("/sessions", response_model=list[ReplaySession])
async def list_sessions(
    limit: int = Query(default=100, ge=1, le=500),
    db: AsyncSession = Depends(get_db),
) -> list[ReplaySession]:
    """List recorded generation sessions (grouped by correlation_id), newest first."""
    return await ReplayApplicationService(db).list_sessions(limit=limit)


@router.get("/events", response_model=list[ReplayEvent])
async def list_events(
    correlation_id: str | None = Query(default=None),
    kind: str | None = Query(default=None),
    limit: int = Query(default=500, ge=1, le=2000),
    db: AsyncSession = Depends(get_db),
) -> list[ReplayEvent]:
    """Return recorded LM calls in replay order (seq ascending), optionally filtered."""
    return await ReplayApplicationService(db).list_events(
        correlation_id=correlation_id, kind=kind, limit=limit
    )
