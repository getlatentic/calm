"""The lesson a draft is for: its plan version, its note, and whether it is closed."""

from __future__ import annotations

import uuid

from calm.lesson_note.domain.note import LessonNote
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.specification.types import ArtefactReviewStatus, ArtefactType
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.concluded_record import is_concluded
from app.domains.artefacts.core.infrastructure.models import Artefact, ContentVersion
from app.domains.artefacts.types.lesson_plan.infrastructure.current_version import (
    current_plan_version,
)
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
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

    async def note_sections(self, plan_version_id: str) -> dict[str, str]:
        """The newest version of the newest note not rejected.

        A note revised after approval keeps its approved body on the row and its revision as a
        newer version, so slides made after the revision follow the revision.
        """
        note = (
            await self._db.execute(
                select(Artefact.artefact_id, Artefact.manifest)
                .where(Artefact.artefact_type == ArtefactType.LESSON_NOTE.value)
                .where(Artefact.review_status != ArtefactReviewStatus.REJECTED)
                .where(Artefact.plan_version_id == plan_version_id)
                .order_by(Artefact.created_at.desc(), Artefact.id.desc())
                .limit(1)
            )
        ).first()
        if note is None:
            return {}
        newest = await self._db.scalar(
            select(ContentVersion.manifest)
            .where(ContentVersion.artefact_id == note.artefact_id)
            .order_by(ContentVersion.number.desc())
            .limit(1)
        )
        sections = LessonNote.model_validate(newest or note.manifest).sections
        return {section.step_id: section.body for section in sections}

    async def concluded(self, plan_version_id: str) -> bool:
        return await is_concluded(self._db, plan_version_id)

    async def same_plan(self, plan_version_id: str, other: str) -> bool:
        plans = await self._db.scalars(
            select(PlanVersion.plan_id).where(PlanVersion.version_id.in_({plan_version_id, other}))
        )
        return len(set(plans.all())) == 1

    async def current_plan_version(self, session_id: str) -> str | None:
        current = await current_plan_version(self._db, uuid.UUID(session_id))
        return current.version_id if current is not None else None
