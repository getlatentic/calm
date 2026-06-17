from __future__ import annotations

from collections.abc import Sequence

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

    async def plan_versions_with_items(
        self,
        db: AsyncSession,
        plan_version_ids: Sequence[str],
    ) -> set[str]:
        """One query: which of the given plan_versions already have an assessment."""
        if not plan_version_ids:
            return set()
        result = await db.execute(
            select(ExitTicketItem.plan_version_id)
            .where(ExitTicketItem.plan_version_id.in_(plan_version_ids))
            .distinct()
        )
        return set(result.scalars().all())

    async def released_plan_versions(
        self,
        db: AsyncSession,
        plan_version_ids: Sequence[str],
    ) -> set[str]:
        """One query: which of the given plan_versions have their assessment released."""
        if not plan_version_ids:
            return set()
        result = await db.execute(
            select(PlanVersion.version_id).where(
                PlanVersion.version_id.in_(plan_version_ids),
                PlanVersion.assessment_released_at.is_not(None),
            )
        )
        return set(result.scalars().all())

    async def is_assessment_released(self, db: AsyncSession, plan_version_id: str) -> bool:
        """Whether the teacher has released this lesson's assessment to students."""
        result = await db.execute(
            select(PlanVersion.assessment_released_at).where(
                PlanVersion.version_id == plan_version_id
            )
        )
        return result.scalar_one_or_none() is not None

    async def set_assessment_released(
        self, db: AsyncSession, *, plan_version_id: str, released_by: str | None
    ) -> bool:
        """Mark the assessment released. Returns False if the plan version is unknown."""
        plan_version = (
            await db.execute(select(PlanVersion).where(PlanVersion.version_id == plan_version_id))
        ).scalar_one_or_none()
        if plan_version is None:
            return False
        from datetime import datetime, timezone

        plan_version.assessment_released_at = datetime.now(timezone.utc)
        plan_version.assessment_released_by = released_by
        await db.commit()
        return True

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

    async def get_submission_by_diagnostic_id_for_update(
        self,
        db: AsyncSession,
        diagnostic_id: str,
    ) -> ExitTicketSubmission | None:
        """Row-lock + return the submission, to serialize survey-attach writes to results JSON.

        attach_exit_assessment_survey does a read-modify-write on the ``results`` JSON; two
        concurrent attaches off the same snapshot would lose one survey. FOR UPDATE (+
        populate_existing to refresh a cached row) makes the second attach build on the first's
        committed survey rather than clobber it.
        """
        result = await db.execute(
            select(ExitTicketSubmission)
            .filter(ExitTicketSubmission.diagnostic_id == diagnostic_id)
            .with_for_update()
            .execution_options(populate_existing=True)
        )
        return result.scalars().first()

    async def submission_exists_for_student_plan(
        self,
        db: AsyncSession,
        *,
        student_id: str,
        plan_version_id: str,
    ) -> bool:
        """True if this learner already has a submission for this lesson (one per pair)."""
        result = await db.execute(
            select(ExitTicketSubmission.id)
            .filter(
                ExitTicketSubmission.student_id == student_id,
                ExitTicketSubmission.plan_version_id == plan_version_id,
            )
            .limit(1)
        )
        return result.scalars().first() is not None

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
