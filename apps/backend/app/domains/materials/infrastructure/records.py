"""Materials read from the artefacts table, and a class test's questions from its items."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.diagnostic_executor import (
    build_diagnostic_payload,
)
from app.domains.artefacts.core.domain.types import ArtefactReviewStatus
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.materials.application.records import MaterialRecord
from app.domains.materials.domain.types import Level, MaterialType
from app.shared.json_types import JsonObject

_MATERIAL_KINDS = [material_type.stored_as.value for material_type in MaterialType]
_PROVENANCE_KEYS = ("specification", "pipeline")


def _record(artefact: Artefact) -> MaterialRecord:
    refs = artefact.artefact_refs or {}
    return MaterialRecord(
        material_id=artefact.artefact_id,
        type=MaterialType.of(artefact.artefact_type),
        level=Level.of(artefact.scope),
        plan_version_id=artefact.plan_version_id,
        student_id=artefact.student_id,
        version=artefact.version,
        review_status=ArtefactReviewStatus(artefact.review_status).value,
        created_at=artefact.created_at,
        provenance={key: refs[key] for key in _PROVENANCE_KEYS if key in refs},
        manifest=artefact.manifest or {},
    )


class SqlAlchemyMaterialRecords:
    """Every material type is an artefact row; nothing else in the table is a material."""

    async def get(self, db: AsyncSession, material_id: str) -> MaterialRecord | None:
        artefact = (
            await db.execute(
                select(Artefact)
                .where(Artefact.artefact_id == material_id)
                .where(Artefact.artefact_type.in_(_MATERIAL_KINDS))
            )
        ).scalar_one_or_none()
        return _record(artefact) if artefact is not None else None

    async def find(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str | None,
        type: MaterialType | None,
        level: Level | None,
        student_id: str | None,
    ) -> list[MaterialRecord]:
        query = select(Artefact).where(
            Artefact.artefact_type.in_([type.stored_as.value] if type else _MATERIAL_KINDS)
        )
        if plan_version_id is not None:
            query = query.where(Artefact.plan_version_id == plan_version_id)
        if level is not None:
            query = query.where(Artefact.scope == level.stored_as.value)
        if student_id is not None:
            query = query.where(Artefact.student_id == student_id)
        rows = await db.execute(query.order_by(Artefact.created_at.desc(), Artefact.id.desc()))
        return [_record(artefact) for artefact in rows.scalars()]

    async def mark_changed(self, db: AsyncSession, material_id: str) -> None:
        artefact = (
            await db.execute(
                select(Artefact).where(Artefact.artefact_id == material_id).with_for_update()
            )
        ).scalar_one()
        artefact.version = artefact.version + 1
        artefact.review_status = ArtefactReviewStatus.PENDING
        await db.commit()


class ClassTestItems:
    """A class test's questions, as the revision conversation already assembles them."""

    async def content(self, db: AsyncSession, plan_version_id: str) -> JsonObject:
        return await build_diagnostic_payload(db, plan_version_id)
