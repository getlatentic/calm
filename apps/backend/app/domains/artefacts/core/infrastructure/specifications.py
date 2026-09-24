"""Specifications in the ``material_specifications`` table."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.specification import MaterialSpecification
from app.domains.artefacts.core.domain.types import ArtefactType
from app.domains.artefacts.core.infrastructure.models import MaterialSpecificationRecord


class MaterialSpecificationNotSeededError(LookupError):
    """No revision of a kind is stored: the specification seed has not run."""


def _specification(row: MaterialSpecificationRecord) -> MaterialSpecification:
    return MaterialSpecification.from_record(
        {
            "kind": row.kind,
            "revision": row.revision,
            "material": row.material,
            "audience": row.audience,
            "levels": row.levels,
            "structure": row.structure,
            "requirements": row.requirements,
            "adaptable": row.adaptable,
        }
    )


class SqlAlchemyMaterialSpecifications:
    """Reads the highest revision of each kind."""

    async def current(self, db: AsyncSession, kind: ArtefactType) -> MaterialSpecification:
        row = (
            await db.execute(
                select(MaterialSpecificationRecord)
                .where(MaterialSpecificationRecord.kind == kind.value)
                .order_by(MaterialSpecificationRecord.revision.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if row is None:
            raise MaterialSpecificationNotSeededError(
                f"material_specification_not_seeded:{kind.value}"
            )
        return _specification(row)

    async def revision(
        self, db: AsyncSession, kind: ArtefactType, revision: int
    ) -> MaterialSpecification:
        row = (
            await db.execute(
                select(MaterialSpecificationRecord)
                .where(MaterialSpecificationRecord.kind == kind.value)
                .where(MaterialSpecificationRecord.revision == revision)
            )
        ).scalar_one_or_none()
        if row is None:
            raise LookupError(f"material_specification_not_found:{kind.value}:{revision}")
        return _specification(row)

    async def all_current(self, db: AsyncSession) -> list[MaterialSpecification]:
        latest = (
            select(
                MaterialSpecificationRecord.kind,
                func.max(MaterialSpecificationRecord.revision).label("revision"),
            )
            .group_by(MaterialSpecificationRecord.kind)
            .subquery()
        )
        rows = (
            await db.execute(
                select(MaterialSpecificationRecord)
                .join(
                    latest,
                    (MaterialSpecificationRecord.kind == latest.c.kind)
                    & (MaterialSpecificationRecord.revision == latest.c.revision),
                )
                .order_by(MaterialSpecificationRecord.kind)
            )
        ).scalars()
        return [_specification(row) for row in rows]

    async def history(self, db: AsyncSession, kind: ArtefactType) -> list[MaterialSpecification]:
        rows = (
            await db.execute(
                select(MaterialSpecificationRecord)
                .where(MaterialSpecificationRecord.kind == kind.value)
                .order_by(MaterialSpecificationRecord.revision)
            )
        ).scalars()
        return [_specification(row) for row in rows]

    async def add_revision(
        self, db: AsyncSession, specification: MaterialSpecification, created_by: str | None
    ) -> MaterialSpecification:
        latest = (
            await db.execute(
                select(func.max(MaterialSpecificationRecord.revision)).where(
                    MaterialSpecificationRecord.kind == specification.kind.value
                )
            )
        ).scalar_one_or_none()
        record = {**specification.to_record(), "revision": (latest or 0) + 1}
        db.add(MaterialSpecificationRecord(**record, created_by=created_by))
        await db.commit()
        return MaterialSpecification.from_record(record)
