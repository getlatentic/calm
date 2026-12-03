"""A session as a guest sees it."""

from __future__ import annotations

from calm.json_types import JsonObject

from app.domains.self_study.application.types import SessionRecord, SessionView


def session_view(record: SessionRecord) -> SessionView:
    """The session and, once it is there, its note."""
    return SessionView(
        session_id=record.session_id,
        plan_version_id=record.plan_version_id,
        title=record.title,
        status=record.status,
        sections_total=record.sections_total,
        steps=note_steps(record.manifest),
        sections_read=record.sections_read,
        failure=record.failure,
    )


def note_steps(manifest: JsonObject | None) -> list[JsonObject]:
    steps = (manifest or {}).get("steps")
    return [step for step in steps if isinstance(step, dict)] if isinstance(steps, list) else []
