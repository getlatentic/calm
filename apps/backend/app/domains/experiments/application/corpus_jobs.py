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

from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.shared.json_types import JsonObject

ProgressFn = Callable[[JsonObject], None]


def _emit(on_progress: ProgressFn | None, event: JsonObject) -> None:
    if on_progress is not None:
        on_progress(event)


class LessonCorpusResult(BaseModel):
    """Completion summary for a batch term-plan generation run."""

    generated: int
    total: int
    lessons: list[JsonObject]


async def generate_term_plans(
    db: AsyncSession,
    *,
    workspace_id: str,
    approve: bool = True,
    lesson_period_id: str | None = None,
    on_progress: ProgressFn | None = None,
) -> JsonObject:
    """Generate (and optionally approve) lesson plans for a workspace.

    Targets every lesson with no approved plan yet, or — when
    ``lesson_period_id`` is given — only that single lesson (the "generate this
    lesson's plan" path on the investigation page).
    """
    from app.domains.artefacts.types.lesson_plan.api.schemas import PlanGenerateRequest
    from app.domains.artefacts.types.lesson_plan.application.service import (
        LessonPlanApplicationService,
    )
    from app.domains.artefacts.types.lesson_plan.drafting.deps import (
        get_lesson_generation_service,
        get_session_plan_validator,
    )
    from app.domains.experiments.application.experiment_context_service import (
        ExperimentContextApplicationService,
    )

    lessons = await ExperimentContextApplicationService().list_workspace_lessons(
        db=db, workspace_id=UUID(str(workspace_id))
    )
    pending = [candidate for candidate in lessons if not candidate.approved_versions]
    if lesson_period_id is not None:
        pending = [c for c in pending if str(c.lesson_period.id) == lesson_period_id]
    total = len(pending)
    _emit(
        on_progress,
        {
            "type": "start",
            "phase": "plans",
            "done": 0,
            "total": total,
            "message": f"Generating {total} lesson plan(s) for the term…",
        },
    )

    # Capture the stable primary keys up front. The non-PK columns/relationships on these
    # LessonPeriod objects are not reliably materialised in the async worker, so touching
    # them triggers a synchronous lazy-load and raises MissingGreenlet; the PK always
    # survives, and generation re-queries by session_id in its own context.
    pending_ids = [str(candidate.lesson_period.id) for candidate in pending]

    generated: list[JsonObject] = []
    for lesson_period_id in pending_ids:
        title = f"Lesson {lesson_period_id[:8]}"
        try:
            service = LessonPlanApplicationService(
                db=db,
                generator=get_lesson_generation_service(),
                validator=get_session_plan_validator(),
            )
            result = await service.generate(PlanGenerateRequest(session_id=lesson_period_id))
            if approve:
                await service.approve(version_id=result.version_id, approved_by="research")
            generated.append(
                {
                    "lesson_period_id": lesson_period_id,
                    "version_id": result.version_id,
                    "title": title,
                }
            )
            _emit(
                on_progress,
                {
                    "type": "progress",
                    "phase": "plans",
                    "done": len(generated),
                    "total": total,
                    "message": f"{title}: plan {'approved' if approve else 'drafted'}",
                },
            )
        except Exception as exc:  # noqa: BLE001 - one lesson's failure shouldn't abort the batch
            await db.rollback()
            reason = type(exc).__name__
            _emit(
                on_progress,
                {
                    "type": "progress",
                    "phase": "plans",
                    "done": len(generated),
                    "total": total,
                    "message": f"{title}: failed ({reason})",
                },
            )

    _emit(
        on_progress,
        {
            "type": "done",
            "phase": "plans",
            "done": len(generated),
            "total": total,
            "message": f"{len(generated)}/{total} lesson plans generated",
        },
    )
    return LessonCorpusResult(generated=len(generated), total=total, lessons=generated).model_dump(
        mode="json"
    )
