"""Content read from the artefacts table, and a class test's questions from its items."""

from __future__ import annotations

from sqlalchemy import ColumnElement, and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.diagnostic_executor import (
    build_diagnostic_payload,
)
from app.domains.artefacts.core.domain.types import ArtefactReviewStatus
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.post_class_review_pack.infrastructure.lesson_pack import (
    is_the_lessons_pack,
)
from app.domains.content.application.records import ContentRecord
from app.domains.content.domain.types import ContentType, Level
from app.shared.json_types import JsonObject

_CONTENT_KINDS = [content_type.stored_as.value for content_type in ContentType]
_PROVENANCE_KEYS = ("origin", "specification", "pipeline")
_REVISION_PACK = ContentType.REVISION_PACK.stored_as.value


def _is_the_lessons_content() -> ColumnElement[bool]:
    """Made for the lesson, not by an experiment's research runs."""
    return or_(
        and_(Artefact.artefact_type == _REVISION_PACK, is_the_lessons_pack()),
        and_(
            Artefact.artefact_type != _REVISION_PACK,
            Artefact.experiment_condition_run_id.is_(None),
        ),
    )


def _record(artefact: Artefact) -> ContentRecord:
    refs = artefact.artefact_refs or {}
    return ContentRecord(
        content_id=artefact.artefact_id,
        type=ContentType.of(artefact.artefact_type),
        level=Level.of(artefact.scope),
        plan_version_id=artefact.plan_version_id,
        student_id=artefact.student_id,
        version=artefact.version,
        review_status=ArtefactReviewStatus(artefact.review_status).value,
        created_at=artefact.created_at,
        provenance={key: refs[key] for key in _PROVENANCE_KEYS if key in refs},
        manifest=artefact.manifest or {},
    )


class SqlAlchemyContentRecords:
    """Every content type is an artefact row; nothing else in the table is content."""

    async def get(self, db: AsyncSession, content_id: str) -> ContentRecord | None:
        artefact = (
            await db.execute(
                select(Artefact)
                .where(Artefact.artefact_id == content_id)
                .where(Artefact.artefact_type.in_(_CONTENT_KINDS))
                .where(_is_the_lessons_content())
            )
        ).scalar_one_or_none()
        return _record(artefact) if artefact is not None else None

    async def find(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str | None,
        type: ContentType | None,
        level: Level | None,
        student_id: str | None,
    ) -> list[ContentRecord]:
        query = select(Artefact).where(
            Artefact.artefact_type.in_([type.stored_as.value] if type else _CONTENT_KINDS),
            _is_the_lessons_content(),
        )
        if plan_version_id is not None:
            query = query.where(Artefact.plan_version_id == plan_version_id)
        if level is not None:
            query = query.where(Artefact.scope == level.stored_as.value)
        if student_id is not None:
            query = query.where(Artefact.student_id == student_id)
        rows = await db.execute(query.order_by(Artefact.created_at.desc(), Artefact.id.desc()))
        return [_record(artefact) for artefact in rows.scalars()]

    async def mark_changed(self, db: AsyncSession, content_id: str) -> None:
        artefact = (
            await db.execute(
                select(Artefact).where(Artefact.artefact_id == content_id).with_for_update()
            )
        ).scalar_one()
        artefact.version = artefact.version + 1
        artefact.review_status = ArtefactReviewStatus.PENDING
        await db.commit()


class ClassTestItems:
    """A class test's questions, as the revision conversation already assembles them."""

    async def content(self, db: AsyncSession, plan_version_id: str) -> JsonObject:
        return await build_diagnostic_payload(db, plan_version_id)
