"""A session as a guest sees it."""

from __future__ import annotations

from app.domains.self_study.application.types import CheckQuestion, SessionRecord, SessionView
from app.domains.self_study.domain.rules import SessionStatus, overall_band


def session_view(record: SessionRecord, questions: list[CheckQuestion]) -> SessionView:
    """The quick check while it is open; afterwards the result and the note so far."""
    answered = record.questions_total is not None and record.questions_correct is not None
    return SessionView(
        session_id=record.session_id,
        plan_version_id=record.plan_version_id,
        title=record.title,
        status=record.status,
        questions=questions if record.status == SessionStatus.CHECKING else [],
        questions_correct=record.questions_correct,
        questions_total=record.questions_total,
        overall_band=overall_band(record.questions_correct or 0, record.questions_total or 0)
        if answered
        else None,
        sections_total=record.sections_total,
        steps=_steps(record),
        sections_read=record.sections_read,
        failure=record.failure,
    )


def _steps(record: SessionRecord) -> list:
    if record.manifest is not None:
        steps = record.manifest.get("steps")
        return list(steps) if isinstance(steps, list) else []
    return record.steps
