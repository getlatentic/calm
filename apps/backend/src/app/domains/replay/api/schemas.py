"""Pydantic contracts for the replay log API."""

from __future__ import annotations

from typing import TYPE_CHECKING

from pydantic import BaseModel

from app.shared.schema_base import UtcDatetime

if TYPE_CHECKING:
    from app.domains.replay.models.generation_event import GenerationEvent


class ReplaySession(BaseModel):
    """A group of recorded LM calls that can be replayed together."""

    correlation_id: str | None
    event_count: int
    kinds: list[str]
    started_at: UtcDatetime | None
    ended_at: UtcDatetime | None
    total_duration_ms: float


class ReplayEvent(BaseModel):
    """One recorded LM call, with the request/response captured for replay."""

    id: str
    seq: int
    kind: str
    model: str
    correlation_id: str | None
    context: dict
    request: dict
    response: dict
    duration_ms: float | None
    token_usage: dict | None
    created_at: UtcDatetime

    @classmethod
    def from_model(cls, event: GenerationEvent) -> ReplayEvent:
        """Build the API contract from a persisted GenerationEvent row."""
        return cls(
            id=str(event.id),
            seq=event.seq,
            kind=event.kind,
            model=event.model,
            correlation_id=event.correlation_id,
            context=event.context or {},
            request=event.request or {},
            response=event.response or {},
            duration_ms=event.duration_ms,
            token_usage=event.token_usage,
            created_at=event.created_at,
        )
