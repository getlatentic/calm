"""Specifications in the ``content_specifications`` table."""

from __future__ import annotations

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.specification import ContentSpecification
from app.domains.artefacts.core.domain.types import ArtefactType
from app.domains.artefacts.core.infrastructure.models import ContentSpecificationRecord


class ContentSpecificationNotSeededError(LookupError):
    """No revision of a kind is stored: the specification seed has not run."""


def _specification(row: ContentSpecificationRecord) -> ContentSpecification:
    return ContentSpecification.from_record(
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


class SqlAlchemyContentSpecifications:
    """Reads the highest revision of each kind."""

    async def current(self, db: AsyncSession, kind: ArtefactType) -> ContentSpecification:
        row = (
            await db.execute(
                select(ContentSpecificationRecord)
                .where(ContentSpecificationRecord.kind == kind.value)
                .order_by(ContentSpecificationRecord.revision.desc())
                .limit(1)
            )
        ).scalar_one_or_none()
        if row is None:
            raise ContentSpecificationNotSeededError(
                f"content_specification_not_seeded:{kind.value}"
            )
        return _specification(row)

    async def revision(
        self, db: AsyncSession, kind: ArtefactType, revision: int
    ) -> ContentSpecification:
        row = (
            await db.execute(
                select(ContentSpecificationRecord)
                .where(ContentSpecificationRecord.kind == kind.value)
                .where(ContentSpecificationRecord.revision == revision)
            )
        ).scalar_one_or_none()
        if row is None:
            raise LookupError(f"content_specification_not_found:{kind.value}:{revision}")
        return _specification(row)

    async def all_current(self, db: AsyncSession) -> list[ContentSpecification]:
        latest = (
            select(
                ContentSpecificationRecord.kind,
                func.max(ContentSpecificationRecord.revision).label("revision"),
            )
            .group_by(ContentSpecificationRecord.kind)
            .subquery()
        )
        rows = (
            await db.execute(
                select(ContentSpecificationRecord)
                .join(
                    latest,
                    (ContentSpecificationRecord.kind == latest.c.kind)
                    & (ContentSpecificationRecord.revision == latest.c.revision),
                )
                .order_by(ContentSpecificationRecord.kind)
            )
        ).scalars()
        return [_specification(row) for row in rows]

    async def history(self, db: AsyncSession, kind: ArtefactType) -> list[ContentSpecification]:
        rows = (
            await db.execute(
                select(ContentSpecificationRecord)
                .where(ContentSpecificationRecord.kind == kind.value)
                .order_by(ContentSpecificationRecord.revision)
            )
        ).scalars()
        return [_specification(row) for row in rows]

    async def add_revision(
        self, db: AsyncSession, specification: ContentSpecification, created_by: str | None
    ) -> ContentSpecification:
        latest = (
            await db.execute(
                select(func.max(ContentSpecificationRecord.revision)).where(
                    ContentSpecificationRecord.kind == specification.kind.value
                )
            )
        ).scalar_one_or_none()
        record = {**specification.to_record(), "revision": (latest or 0) + 1}
        db.add(ContentSpecificationRecord(**record, created_by=created_by))
        await db.commit()
        return ContentSpecification.from_record(record)
