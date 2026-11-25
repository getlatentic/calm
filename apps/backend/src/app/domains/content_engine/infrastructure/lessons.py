"""The lesson a draft is for: its plan version, its approved note, and whether it is closed."""

from __future__ import annotations

import uuid

from calm.lesson_note.domain.note import LessonNote
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.specification.types import ArtefactReviewStatus, ArtefactType
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.concluded_record import is_concluded
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)


class SqlAlchemyLessons:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def plan(self, plan_version_id: str) -> SessionPlanView | None:
        session_plan = await self._db.scalar(
            select(PlanVersion.session_plan).where(PlanVersion.version_id == plan_version_id)
        )
        return SessionPlanView.model_validate(session_plan) if session_plan is not None else None

    async def approved_note_sections(self, plan_version_id: str) -> dict[str, str]:
        manifest = await self._db.scalar(
            select(Artefact.manifest)
            .where(Artefact.artefact_type == ArtefactType.LESSON_NOTE.value)
            .where(Artefact.review_status == ArtefactReviewStatus.APPROVED)
            .where(Artefact.plan_version_id == plan_version_id)
            .order_by(Artefact.reviewed_at.desc(), Artefact.id.desc())
            .limit(1)
        )
        if manifest is None:
            return {}
        note = LessonNote.model_validate(manifest)
        return {section.step_id: section.body for section in note.sections}

    async def concluded(self, plan_version_id: str) -> bool:
        return await is_concluded(self._db, plan_version_id)

    async def approved_plan_version(self, session_id: str) -> str | None:
        return await self._db.scalar(
            select(PlanVersion.version_id)
            .join(LessonPlan, LessonPlan.plan_id == PlanVersion.plan_id)
            .where(LessonPlan.lesson_period_id == uuid.UUID(session_id))
            .where(PlanVersion.status == PlanVersionStatus.APPROVED)
            .order_by(PlanVersion.approved_at.desc(), PlanVersion.id.desc())
            .limit(1)
        )
