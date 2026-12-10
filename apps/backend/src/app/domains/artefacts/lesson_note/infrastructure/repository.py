"""Lesson notes in the artefacts table, and the plan versions they are written for."""

from __future__ import annotations

from calm.json_types import JsonObject
from calm.lesson_note.domain.note import LessonNote
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.specification.types import (
    ArtefactReviewStatus,
    ArtefactScope,
    ArtefactType,
)
from calm.versions import VersionHistory
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.core.infrastructure.versions import (
    record_first_version,
    record_version,
    version_body,
    versions_of,
)
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.shared.ids import PublicIdPrefix, new_public_id

_KIND = ArtefactType.LESSON_NOTE.value


class SqlAlchemyLessonNotes:
    """Stores each note as a class-level artefact, pending the teacher's review."""

    async def plan(self, db: AsyncSession, plan_version_id: str) -> SessionPlanView | None:
        session_plan = (
            await db.execute(
                select(PlanVersion.session_plan).where(PlanVersion.version_id == plan_version_id)
            )
        ).scalar_one_or_none()
        if session_plan is None:
            return None
        return SessionPlanView.model_validate(session_plan)

    async def add(
        self,
        db: AsyncSession,
        note: LessonNote,
        artefact_refs: JsonObject,
        *,
        chat_id: str | None = None,
        parts: JsonObject | None = None,
    ) -> Artefact:
        artefact = Artefact(
            artefact_id=new_public_id(PublicIdPrefix.ARTEFACT),
            artefact_type=_KIND,
            scope=ArtefactScope.CLASS_LEVEL.value,
            plan_version_id=note.plan_version_id,
            manifest=note.model_dump(mode="json"),
            artefact_refs=artefact_refs,
            review_status=ArtefactReviewStatus.PENDING,
        )
        db.add(artefact)
        await db.flush()
        if chat_id is not None or parts is not None:
            await record_first_version(db, artefact, chat_id, parts=parts)
        return artefact

    async def latest(self, db: AsyncSession, plan_version_id: str) -> Artefact | None:
        return (
            await db.execute(
                select(Artefact)
                .where(Artefact.artefact_type == _KIND)
                .where(Artefact.plan_version_id == plan_version_id)
                .order_by(Artefact.created_at.desc(), Artefact.id.desc())
                .limit(1)
            )
        ).scalar_one_or_none()

    async def get(self, db: AsyncSession, artefact_id: str) -> Artefact | None:
        return (
            await db.execute(
                select(Artefact)
                .where(Artefact.artefact_id == artefact_id)
                .where(Artefact.artefact_type == _KIND)
            )
        ).scalar_one_or_none()

    async def history(self, db: AsyncSession, artefact_id: str) -> VersionHistory | None:
        note = await self.get(db, artefact_id)
        if note is None:
            return None
        approved = note.version if note.review_status == ArtefactReviewStatus.APPROVED else None
        return VersionHistory(tuple(await versions_of(db, note)), approved)

    async def version_body(
        self, db: AsyncSession, artefact_id: str, number: int
    ) -> JsonObject | None:
        note = await self.get(db, artefact_id)
        return None if note is None else await version_body(db, note, number)

    async def revise(  # noqa: PLR0913  (a version, and where it was made from)
        self,
        db: AsyncSession,
        artefact_id: str,
        manifest: JsonObject,
        *,
        summary: str | None,
        based_on: int | None = None,
        chat_id: str | None = None,
        parts: JsonObject | None = None,
    ) -> int:
        # Locked so the new version serializes against a teacher approving the note.
        note = (
            await db.execute(
                select(Artefact)
                .where(Artefact.artefact_id == artefact_id)
                .where(Artefact.artefact_type == _KIND)
                .with_for_update()
                .execution_options(populate_existing=True)
            )
        ).scalar_one_or_none()
        if note is None:
            raise LookupError(f"lesson_note_not_found:{artefact_id}")
        return await record_version(
            db, note, manifest, summary=summary, based_on=based_on, chat_id=chat_id, parts=parts
        )
