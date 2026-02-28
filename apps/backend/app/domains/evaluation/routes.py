from __future__ import annotations

from collections import Counter

from fastapi import APIRouter, Depends
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.events.models.events import Event

router = APIRouter(prefix="/evaluation", tags=["evaluation"])


@router.get("/summary")
async def evaluation_summary(
    pack_id: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> dict:
    stmt = select(Event)
    if pack_id:
        stmt = stmt.filter(Event.pack_id == pack_id)

    result = await db.execute(stmt)
    events = result.scalars().all()
    counts = Counter(event.event_type for event in events)

    return {
        "pack_id": pack_id,
        "total_events": len(events),
        "by_type": dict(counts),
    }
