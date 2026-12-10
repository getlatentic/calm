"""Writes each recorded model call to ``generation_events``.

It uses the sync session, so it works from async request handlers and from the jobs'
processes alike.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from calm.generation_log import Generation, GenerationLog
from calm.generation_log.log import jsonable

from app.db.session import SessionLocal
from app.domains.generation_log.models.generation_event import GenerationEvent


def event_fields(generation: Generation) -> dict[str, Any]:
    """A recorded call as a ``generation_events`` row: its kind and run come from its tags."""
    tags = dict(generation.tags)
    kind = str(tags.pop("kind", "lm_call"))
    correlation_id = (
        tags.pop("correlation_id", None)
        or tags.get("plan_version_id")
        or tags.get("artefact_plan_id")
    )
    return {
        "kind": kind,
        "model": generation.model,
        "correlation_id": str(correlation_id) if correlation_id is not None else None,
        "context": jsonable(tags),
        "request": generation.request,
        "response": generation.response,
        "duration_ms": generation.duration_ms,
        "token_usage": generation.token_usage,
    }


def usage_only(fields: dict[str, Any]) -> dict[str, Any]:
    """A row without the call's prompt and reply: what it cost, not what it said."""
    return {**fields, "request": {}, "response": {}}


class GenerationEventSink:
    def __init__(self, *, full: bool = True) -> None:
        self._full = full

    def write(self, generation: Generation) -> None:
        self.write_all([generation])

    def write_all(self, generations: Sequence[Generation]) -> None:
        rows = [event_fields(generation) for generation in generations]
        with SessionLocal() as session:
            session.add_all(
                GenerationEvent(**(row if self._full else usage_only(row))) for row in rows
            )
            session.commit()


def database_generation_log(*, full: bool = True) -> GenerationLog:
    """The log the app records model calls in; ``full`` keeps each call's prompt and reply too."""
    return GenerationLog(GenerationEventSink(full=full))
