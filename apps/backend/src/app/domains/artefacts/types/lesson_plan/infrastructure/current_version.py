"""Read the plan version a lesson's materials are made from."""

from __future__ import annotations

import uuid

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.domain.current_version import (
    VersionStanding,
    current_version,
)
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)

_LIVE = (PlanVersionStatus.DRAFT, PlanVersionStatus.APPROVED)


async def current_plan_version(
    db: AsyncSession, lesson_period_id: uuid.UUID
) -> VersionStanding | None:
    """The lesson's current plan version; none while it has no plan that is not closed."""
    rows = await db.execute(
        select(
            PlanVersion.version_id,
            PlanVersion.status,
            PlanVersion.approved_at,
            PlanVersion.created_at,
        )
        .join(LessonPlan, LessonPlan.plan_id == PlanVersion.plan_id)
        .where(LessonPlan.lesson_period_id == lesson_period_id)
        .where(PlanVersion.status.in_(_LIVE))
    )
    return current_version([VersionStanding(*row) for row in rows.all()])
