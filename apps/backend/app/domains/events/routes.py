"""Event ingestion routes."""
import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.events.models.events import Event
from app.domains.events.schemas.events import EventIn, EventOut

router = APIRouter(prefix="/events", tags=["events"])


@router.post("", response_model=EventOut)
async def ingest_event(
    payload: EventIn,
    db: AsyncSession = Depends(get_db),
) -> EventOut:
    event_id = payload.event_id or uuid.uuid4().hex
    event_timestamp = payload.event_timestamp or datetime.now(timezone.utc)

    result = await db.execute(select(Event).filter(Event.event_id == event_id))
    existing = result.scalars().first()
    if existing:
        raise HTTPException(status_code=409, detail="event_id already exists")

    event = Event(
        event_id=event_id,
        student_id=payload.student_id,
        pack_id=payload.pack_id,
        event_type=payload.event_type,
        payload=payload.payload,
        event_timestamp=event_timestamp,
    )
    db.add(event)
    await db.commit()

    return EventOut(event_id=event_id, status="ok")
