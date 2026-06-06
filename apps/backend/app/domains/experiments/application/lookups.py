"""Repository + 404 lookup helpers shared between the experiments services.

Each helper pairs a repo call with the typed ``ExperimentApplicationError(404)``
the API expects when the row is absent. Centralised so the not-found policy
(error code + detail string) lives in one place — both the main
``ExperimentApplicationService`` and the ``ExperimentContextApplicationService``
delegate to these rather than carrying duplicate inline guards.
"""

from __future__ import annotations

import uuid
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.teaching.models import LessonPeriod, TeacherWorkspace


def safe_uuid(value: str | None) -> uuid.UUID | None:
    """Parse a string as UUID, returning ``None`` on any malformed input."""
    if value is None:
        return None
    try:
        return uuid.UUID(value)
    except ValueError:
        return None


async def workspace_or_error(
    repository: ExperimentRepositoryPort,
    db: AsyncSession,
    workspace_id: UUID,
) -> TeacherWorkspace:
    """Fetch a teacher workspace by id; raise 404 if absent."""
    workspace = await repository.get_workspace(db, workspace_id)
    if workspace is None:
        raise ExperimentApplicationError(404, "teacher_workspace_not_found")
    return workspace


async def plan_version_record_or_error(
    repository: ExperimentRepositoryPort,
    db: AsyncSession,
    plan_version_id: str,
) -> tuple[PlanVersion, LessonPlan]:
    """Fetch the (plan_version, lesson_plan) record by id; raise 404 if absent."""
    record = await repository.get_plan_version_plan(db, plan_version_id=plan_version_id)
    if record is None:
        raise ExperimentApplicationError(404, "plan_version_not_found")
    return record


async def resolve_lesson_period(
    repository: ExperimentRepositoryPort,
    db: AsyncSession,
    session_id: str,
) -> LessonPeriod | None:
    """Treat ``session_id`` as a lesson-period UUID and fetch it (``None`` on parse fail)."""
    lesson_period_id = safe_uuid(session_id)
    if lesson_period_id is None:
        return None
    return await repository.get_lesson_period(db, lesson_period_id)
