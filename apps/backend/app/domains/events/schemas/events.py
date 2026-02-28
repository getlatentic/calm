"""Pydantic schemas for event ingestion."""
from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class EventIn(BaseModel):
    event_id: str | None = None
    student_id: str | None = None
    pack_id: str | None = None
    event_type: str = Field(..., min_length=1)
    payload: dict[str, Any] = Field(default_factory=dict)
    event_timestamp: datetime | None = None


class EventOut(BaseModel):
    event_id: str
    status: str
