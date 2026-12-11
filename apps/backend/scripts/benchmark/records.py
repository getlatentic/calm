"""What the app stored about a chat: its events, and the usage rows of the model calls it made."""

from __future__ import annotations

from collections.abc import Collection

from sqlalchemy import select

from app.db.session import SessionLocal
from app.domains.artefact_revision.models.revision import ChatEvent, RevisionThread
from app.domains.generation_log.models.generation_event import GenerationEvent
from scripts.benchmark.runs import Event, Usage


def chat_events(chat_id: str) -> list[Event]:
    with SessionLocal() as db:
        rows = db.execute(
            select(ChatEvent.kind, ChatEvent.data, ChatEvent.created_at)
            .join(RevisionThread, RevisionThread.id == ChatEvent.thread_db_id)
            .where(RevisionThread.revision_thread_id == chat_id)
            .order_by(ChatEvent.seq)
        ).all()
    return [Event(kind, data, at) for kind, data, at in rows]


def usage_of(correlation_ids: Collection[str]) -> list[Usage]:
    """The calls tagged with any of ``correlation_ids``: a chat's own, and its drafts' checks."""
    with SessionLocal() as db:
        rows = db.execute(
            select(GenerationEvent.model, GenerationEvent.context, GenerationEvent.token_usage)
            .where(GenerationEvent.correlation_id.in_(list(correlation_ids)))
            .order_by(GenerationEvent.seq)
        ).all()
    return [
        Usage(
            model,
            str((context or {}).get("role", "unknown")),
            tokens,
            cache_missed=bool((context or {}).get("cache_missed")),
        )
        for model, context, tokens in rows
    ]
