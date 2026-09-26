"""Content read from where each type is stored, and a class test's questions from its items."""

from __future__ import annotations

from datetime import datetime

from sqlalchemy import ColumnElement, Select, and_, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.concluded_record import is_concluded
from app.domains.artefact_revision.application.diagnostic_executor import (
    build_diagnostic_payload,
)
from app.domains.artefacts.core.domain.types import ArtefactReviewStatus
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.artefacts.types.post_class_review_pack.infrastructure.lesson_pack import (
    is_the_lessons_pack,
    the_lessons_class_pack,
)
from app.domains.content.application.records import ContentRecord
from app.domains.content.domain.types import ContentType, Level
from app.domains.content.infrastructure.lesson_plans import LessonPlanRecords
from app.domains.experiments.domain.types import ExperimentLifecycleStatus
from app.domains.experiments.infrastructure.models import Experiment
from app.shared.json_types import JsonObject

#: The types stored as artefact rows; a lesson plan lives in its own tables.
_ARTEFACT_TYPES = [t for t in ContentType if t is not ContentType.LESSON_PLAN]
_ARTEFACT_KINDS = [content_type.stored_as.value for content_type in _ARTEFACT_TYPES]
_PROVENANCE_KEYS = ("origin", "specification", "pipeline")
_REVISION_PACK = ContentType.REVISION_NOTE.stored_as.value


def _is_the_lessons_content() -> ColumnElement[bool]:
    """Made for the lesson, not by an experiment's research runs."""
    return or_(
        and_(Artefact.artefact_type == _REVISION_PACK, is_the_lessons_pack()),
        and_(
            Artefact.artefact_type != _REVISION_PACK,
            Artefact.experiment_condition_run_id.is_(None),
        ),
    )


def _record(artefact: Artefact, concluded_at: datetime | None) -> ContentRecord:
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
        read_only=concluded_at is not None,
    )


def _with_conclusion() -> Select[tuple[Artefact, datetime | None]]:
    return select(Artefact, PlanVersion.concluded_at).outerjoin(
        PlanVersion, PlanVersion.version_id == Artefact.plan_version_id
    )


class _ArtefactRecords:
    """The content stored as artefact rows; nothing else in the table is content."""

    async def get(self, db: AsyncSession, content_id: str) -> ContentRecord | None:
        row = (
            await db.execute(
                _with_conclusion()
                .where(Artefact.artefact_id == content_id)
                .where(Artefact.artefact_type.in_(_ARTEFACT_KINDS))
                .where(_is_the_lessons_content())
            )
        ).one_or_none()
        return _record(*row) if row is not None else None

    async def find(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str | None,
        type: ContentType | None,
        level: Level | None,
        student_id: str | None,
    ) -> list[ContentRecord]:
        query = _with_conclusion().where(
            Artefact.artefact_type.in_([type.stored_as.value] if type else _ARTEFACT_KINDS),
            _is_the_lessons_content(),
        )
        if plan_version_id is not None:
            query = query.where(Artefact.plan_version_id == plan_version_id)
        if level is not None:
            query = query.where(Artefact.scope == level.stored_as.value)
        if student_id is not None:
            query = query.where(Artefact.student_id == student_id)
        rows = await db.execute(query.order_by(Artefact.created_at.desc(), Artefact.id.desc()))
        return [_record(artefact, concluded_at) for artefact, concluded_at in rows.all()]

    async def mark_changed(self, db: AsyncSession, content_id: str) -> None:
        artefact = (
            await db.execute(
                select(Artefact).where(Artefact.artefact_id == content_id).with_for_update()
            )
        ).scalar_one()
        artefact.version = artefact.version + 1
        artefact.review_status = ArtefactReviewStatus.PENDING
        await db.commit()


class SqlAlchemyContentRecords:
    """Every content type, wherever it is stored."""

    def __init__(self) -> None:
        self._artefacts = _ArtefactRecords()
        self._plans = LessonPlanRecords()

    async def get(self, db: AsyncSession, content_id: str) -> ContentRecord | None:
        found = await self._artefacts.get(db, content_id)
        return found if found is not None else await self._plans.get(db, content_id)

    async def find(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str | None,
        type: ContentType | None,
        level: Level | None,
        student_id: str | None,
    ) -> list[ContentRecord]:
        found: list[ContentRecord] = []
        if type is not ContentType.LESSON_PLAN:
            found += await self._artefacts.find(
                db, plan_version_id=plan_version_id, type=type, level=level, student_id=student_id
            )
        if (
            type in (None, ContentType.LESSON_PLAN)
            and level in (None, Level.CLASS)
            and not student_id
        ):
            found += await self._plans.find(db, plan_version_id=plan_version_id)
        return sorted(found, key=_newest_first)

    async def mark_changed(self, db: AsyncSession, content_id: str) -> None:
        await self._artefacts.mark_changed(db, content_id)

    async def concluded(self, db: AsyncSession, plan_version_id: str) -> bool:
        return await is_concluded(db, plan_version_id)

    async def class_pack_awaits_its_experiment(
        self, db: AsyncSession, plan_version_id: str
    ) -> bool:
        running = await db.scalar(
            select(Experiment.id)
            .where(Experiment.plan_version_id == plan_version_id)
            .where(Experiment.lifecycle_status != ExperimentLifecycleStatus.ENDED)
            .limit(1)
        )
        return running is not None and await the_lessons_class_pack(db, plan_version_id) is None


def _newest_first(record: ContentRecord) -> tuple[bool, float]:
    created = record.created_at.timestamp() if record.created_at is not None else 0.0
    return (record.created_at is None, -created)


class ClassTestItems:
    """A class test's questions, as the revision conversation already assembles them."""

    async def content(self, db: AsyncSession, plan_version_id: str) -> JsonObject:
        return await build_diagnostic_payload(db, plan_version_id)
