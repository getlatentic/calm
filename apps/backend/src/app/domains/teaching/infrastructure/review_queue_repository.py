"""What waits for the teacher's review in each lesson of a class."""

from __future__ import annotations

import uuid
from collections import defaultdict
from dataclasses import dataclass

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.types import ArtefactReviewStatus, ArtefactScope
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.teaching.models import LessonPeriod, SchemeOfWork, TeacherWorkspace


@dataclass(frozen=True)
class LessonReviewCounts:
    plans_to_approve: int = 0
    materials_to_review: int = 0
    notes_to_review: int = 0


class ReviewQueueRepository:
    async def counts_by_lesson(
        self, db: AsyncSession, workspace_id: uuid.UUID
    ) -> dict[uuid.UUID, LessonReviewCounts]:
        """The lessons of the workspace's subject that have something to review, with what."""
        plans = await self._draft_plans(db, workspace_id)
        materials = await self._pending_artefacts(db, workspace_id)
        found: dict[uuid.UUID, dict[str, int]] = defaultdict(dict)
        for lesson, count in plans.items():
            found[lesson]["plans_to_approve"] = count
        for (lesson, scope), count in materials.items():
            key = (
                "notes_to_review"
                if scope == ArtefactScope.LEARNER_LEVEL.value
                else "materials_to_review"
            )
            found[lesson][key] = count
        return {lesson: LessonReviewCounts(**counts) for lesson, counts in found.items()}

    async def _draft_plans(self, db: AsyncSession, workspace_id: uuid.UUID) -> dict[uuid.UUID, int]:
        rows = (
            await db.execute(
                self._versions_of_subject(workspace_id)
                .with_only_columns(LessonPeriod.id, func.count(PlanVersion.id))
                .where(PlanVersion.status == PlanVersionStatus.DRAFT)
                .group_by(LessonPeriod.id)
            )
        ).all()
        return {lesson: count for lesson, count in rows}

    async def _pending_artefacts(
        self, db: AsyncSession, workspace_id: uuid.UUID
    ) -> dict[tuple[uuid.UUID, str], int]:
        rows = (
            await db.execute(
                self._versions_of_subject(workspace_id)
                .with_only_columns(LessonPeriod.id, Artefact.scope, func.count(Artefact.id))
                .join(Artefact, Artefact.plan_version_id == PlanVersion.version_id)
                .where(Artefact.review_status == ArtefactReviewStatus.PENDING)
                .group_by(LessonPeriod.id, Artefact.scope)
            )
        ).all()
        return {(lesson, scope): count for lesson, scope, count in rows}

    @staticmethod
    def _versions_of_subject(workspace_id: uuid.UUID) -> Select[tuple[PlanVersion]]:
        """Every plan version of the workspace's subject, joined to its lesson."""
        return (
            select(PlanVersion)
            .join(LessonPlan, LessonPlan.plan_id == PlanVersion.plan_id)
            .join(LessonPeriod, LessonPeriod.id == LessonPlan.lesson_period_id)
            .join(SchemeOfWork, SchemeOfWork.id == LessonPeriod.scheme_of_work_id)
            .join(
                TeacherWorkspace,
                TeacherWorkspace.term_class_subject_id == SchemeOfWork.term_class_subject_id,
            )
            .where(TeacherWorkspace.id == workspace_id)
        )
