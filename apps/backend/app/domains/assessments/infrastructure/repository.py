from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.learners.models import LearnerProfile


class AssessmentRepository:
    async def get_exit_ticket_items(
        self,
        db: AsyncSession,
        plan_version_id: str,
    ) -> list[ExitTicketItem]:
        result = await db.execute(
            select(ExitTicketItem).filter(ExitTicketItem.plan_version_id == plan_version_id)
        )
        return list(result.scalars().all())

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

    async def list_submissions_for_student(
        self,
        db: AsyncSession,
        student_id: str,
    ) -> list[ExitTicketSubmission]:
        result = await db.execute(
            select(ExitTicketSubmission)
            .filter(ExitTicketSubmission.student_id == student_id)
            .order_by(ExitTicketSubmission.created_at.desc())
        )
        return list(result.scalars().all())

    async def save_submission(
        self,
        db: AsyncSession,
        submission: ExitTicketSubmission,
    ) -> ExitTicketSubmission:
        db.add(submission)
        await db.commit()
        await db.refresh(submission)
        return submission
