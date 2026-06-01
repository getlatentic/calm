from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.assessments.models.student_item_response import StudentItemResponse
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.learners.models import LearnerProfile


class AssessmentRepository:
    async def list_items_for_plan(
        self,
        db: AsyncSession,
        plan_version_id: str,
    ) -> list[ExitTicketItem]:
        result = await db.execute(
            select(ExitTicketItem)
            .filter(ExitTicketItem.plan_version_id == plan_version_id)
            .order_by(ExitTicketItem.created_at)
        )
        return list(result.scalars().all())

    async def save_items(
        self,
        db: AsyncSession,
        items: list[ExitTicketItem],
    ) -> list[ExitTicketItem]:
        db.add_all(items)
        await db.commit()
        for item in items:
            await db.refresh(item)
        return items

    async def save_item_responses(
        self,
        db: AsyncSession,
        responses: list[StudentItemResponse],
    ) -> None:
        db.add_all(responses)
        await db.commit()

    async def resolve_subtopic_id(
        self,
        db: AsyncSession,
        plan_version_id: str,
    ) -> str | None:
        """Resolve the curriculum subtopic_id a plan version teaches.

        The app-service path uses a LessonPeriod UUID as the plan's session_id, so
        PlanVersion -> LessonPlan.session_id -> LessonPeriod.subtopic_id gives the
        real (FK-valid) subtopic_id for exit-ticket items.
        """
        from uuid import UUID

        from app.domains.teaching.models.syllabus import LessonPeriod

        version = (
            await db.execute(
                select(PlanVersion).filter(PlanVersion.version_id == plan_version_id)
            )
        ).scalars().first()
        if version is None:
            return None
        plan = (
            await db.execute(
                select(LessonPlan).filter(LessonPlan.plan_id == version.plan_id)
            )
        ).scalars().first()
        if plan is None or not plan.session_id:
            return None
        try:
            period_id = UUID(plan.session_id)
        except ValueError:
            return None
        return (
            await db.execute(
                select(LessonPeriod.subtopic_id).filter(LessonPeriod.id == period_id)
            )
        ).scalars().first()

    async def get_student(
        self,
        db: AsyncSession,
        student_id: str,
    ) -> LearnerProfile | None:
        result = await db.execute(
            select(LearnerProfile).filter(LearnerProfile.student_id == student_id)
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

    async def get_submission_by_diagnostic_id(
        self,
        db: AsyncSession,
        diagnostic_id: str,
    ) -> ExitTicketSubmission | None:
        result = await db.execute(
            select(ExitTicketSubmission).filter(ExitTicketSubmission.diagnostic_id == diagnostic_id)
        )
        return result.scalars().first()

    async def save_submission(
        self,
        db: AsyncSession,
        submission: ExitTicketSubmission,
    ) -> ExitTicketSubmission:
        db.add(submission)
        await db.commit()
        await db.refresh(submission)
        return submission
