"""A class's learners, each with their latest class-test submission for the workspace's subject."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.assessments.models.exit_ticket import ExitTicketSubmission
from app.domains.learners.models.learner import LearnerProfile
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import TeacherWorkspace
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork
from app.shared.json_types import JsonObject


@dataclass(frozen=True)
class LatestTest:
    lesson_title: str
    results: JsonObject
    taken_at: datetime


@dataclass(frozen=True)
class ClassLearnerRow:
    student_id: str
    full_name: str
    latest_test: LatestTest | None


class ClassTestRepository:
    async def learners_with_latest_test(
        self, db: AsyncSession, workspace_id: uuid.UUID
    ) -> list[ClassLearnerRow] | None:
        """Every learner of the workspace's class, or None when the workspace does not exist."""
        offering = (
            await db.execute(
                select(TermClassSubject)
                .join(
                    TeacherWorkspace,
                    TeacherWorkspace.term_class_subject_id == TermClassSubject.id,
                )
                .where(TeacherWorkspace.id == workspace_id)
            )
        ).scalar_one_or_none()
        if offering is None:
            return None

        learners = (
            await db.execute(
                select(LearnerProfile.student_id, LearnerProfile.full_name)
                .where(LearnerProfile.class_id == offering.class_id)
                .order_by(LearnerProfile.full_name)
            )
        ).all()
        latest = await self._latest_test_per_learner(
            db, offering.id, [student_id for student_id, _ in learners]
        )
        return [
            ClassLearnerRow(student_id, full_name, latest.get(student_id))
            for student_id, full_name in learners
        ]

    async def _latest_test_per_learner(
        self, db: AsyncSession, offering_id: uuid.UUID, student_ids: list[str]
    ) -> dict[str, LatestTest]:
        if not student_ids:
            return {}
        newest_first = func.row_number().over(
            partition_by=ExitTicketSubmission.student_id,
            order_by=ExitTicketSubmission.created_at.desc(),
        )
        ranked = (
            select(
                ExitTicketSubmission.student_id.label("student_id"),
                ExitTicketSubmission.results.label("results"),
                ExitTicketSubmission.created_at.label("taken_at"),
                LessonPlan.title.label("lesson_title"),
                newest_first.label("rank"),
            )
            .join(PlanVersion, PlanVersion.version_id == ExitTicketSubmission.plan_version_id)
            .join(LessonPlan, LessonPlan.plan_id == PlanVersion.plan_id)
            .join(LessonPeriod, LessonPeriod.id == LessonPlan.lesson_period_id)
            .join(SchemeOfWork, SchemeOfWork.id == LessonPeriod.scheme_of_work_id)
            .where(
                SchemeOfWork.term_class_subject_id == offering_id,
                ExitTicketSubmission.student_id.in_(student_ids),
            )
            .subquery()
        )
        rows = (
            await db.execute(
                select(
                    ranked.c.student_id,
                    ranked.c.results,
                    ranked.c.taken_at,
                    ranked.c.lesson_title,
                ).where(ranked.c.rank == 1)
            )
        ).all()
        return {
            row.student_id: LatestTest(row.lesson_title, row.results, row.taken_at) for row in rows
        }
