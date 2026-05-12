from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.learners.models.learner import LearnerProfile


class PostClassReviewPackRepository:
    async def get_learner(
        self,
        db: AsyncSession,
        learner_id: str,
    ) -> LearnerProfile | None:
        result = await db.execute(
            select(LearnerProfile).filter(LearnerProfile.student_id == learner_id)
        )
        return result.scalars().first()

    async def get_plan_version(
        self,
        db: AsyncSession,
        plan_version_id: str,
    ) -> PlanVersion | None:
        result = await db.execute(
            select(PlanVersion).filter(PlanVersion.version_id == plan_version_id)
        )
        return result.scalars().first()

    async def get_diagnostic(
        self,
        db: AsyncSession,
        diagnostic_id: str,
    ) -> ExitTicketSubmission | None:
        result = await db.execute(
            select(ExitTicketSubmission).filter(ExitTicketSubmission.diagnostic_id == diagnostic_id)
        )
        return result.scalars().first()

    async def list_batch_learners(
        self,
        db: AsyncSession,
        *,
        learner_ids: list[str] | None,
        grade: str | None,
        track: str | None,
        class_id: str | None,
        field_of_study: str | None,
    ) -> list[LearnerProfile]:
        stmt = select(LearnerProfile)
        if learner_ids:
            stmt = stmt.filter(LearnerProfile.student_id.in_(learner_ids))
        if grade:
            stmt = stmt.filter(LearnerProfile.grade == grade)
        if track:
            stmt = stmt.filter(LearnerProfile.track == track)
        if class_id:
            stmt = stmt.filter(LearnerProfile.class_id == class_id)
        if field_of_study:
            stmt = stmt.filter(LearnerProfile.field_of_study == field_of_study)
        result = await db.execute(stmt.order_by(LearnerProfile.created_at.desc()))
        return list(result.scalars().all())
