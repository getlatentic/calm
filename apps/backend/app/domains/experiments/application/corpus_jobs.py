"""Batch lesson-plan generation for a whole term (research testing convenience).

Enumerates a workspace's lessons that lack an approved plan and generates one for each
via the real lesson-plan pipeline; with ``approve=True`` it also approves each (which
triggers the exit-ticket diagnostic), so the term's corpus is ready for the experiment /
synthetic run in one go. Long-running — driven by a Celery task with live WS progress.
Research-only.
"""

from __future__ import annotations

from collections.abc import Callable
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.json_types import JsonObject

ProgressFn = Callable[[JsonObject], None]


def _emit(on_progress: ProgressFn | None, event: JsonObject) -> None:
    if on_progress is not None:
        on_progress(event)


async def generate_term_plans(
    db: AsyncSession,
    *,
    workspace_id: str,
    approve: bool = True,
    on_progress: ProgressFn | None = None,
) -> JsonObject:
    """Generate (and optionally approve) a lesson plan for every lesson in the workspace
    that has no approved plan yet."""
    from app.domains.artefacts.types.lesson_plan.api.schemas import PlanGenerateRequest
    from app.domains.artefacts.types.lesson_plan.application.service import (
        LessonPlanApplicationService,
    )
    from app.domains.experiments.application.service import ExperimentApplicationService

    lessons = await ExperimentApplicationService().list_workspace_lessons(
        db=db, workspace_id=UUID(str(workspace_id))
    )
    pending = [candidate for candidate in lessons if not candidate.approved_versions]
    total = len(pending)
    _emit(on_progress, {"type": "start", "phase": "plans", "done": 0, "total": total,
                        "message": f"Generating {total} lesson plan(s) for the term…"})

    generated: list[JsonObject] = []
    for candidate in pending:
        lesson = candidate.lesson_period
        subtopic_title = lesson.subtopic.title if lesson.subtopic else "Lesson"
        title = lesson.title or subtopic_title
        try:
            service = LessonPlanApplicationService(db=db)
            result = await service.generate(PlanGenerateRequest(session_id=str(lesson.id)))
            if approve:
                await service.approve(version_id=result.version_id, approved_by="research")
            generated.append({
                "lesson_period_id": str(lesson.id),
                "version_id": result.version_id,
                "title": title,
            })
            _emit(on_progress, {"type": "progress", "phase": "plans", "done": len(generated),
                                "total": total,
                                "message": f"{title}: plan {'approved' if approve else 'drafted'}"})
        except Exception as exc:  # noqa: BLE001 - one lesson's failure shouldn't abort the batch
            await db.rollback()
            reason = type(exc).__name__
            _emit(on_progress, {"type": "progress", "phase": "plans", "done": len(generated),
                                "total": total, "message": f"{title}: failed ({reason})"})

    _emit(on_progress, {"type": "done", "phase": "plans", "done": len(generated), "total": total,
                        "message": f"{len(generated)}/{total} lesson plans generated"})
    return {"generated": len(generated), "total": total, "lessons": generated}
