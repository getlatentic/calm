"""Generators in the ``content_type_generators`` table."""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.domain.generators import (
    GeneratorBinding,
    GeneratorStatus,
    Harness,
    SchemaSource,
)
from app.domains.content.domain.types import Level
from app.domains.content.infrastructure.models import ContentTypeGeneratorRecord


def _binding(row: ContentTypeGeneratorRecord) -> GeneratorBinding:
    return GeneratorBinding(
        type_slug=row.type_slug,
        level=Level(row.level),
        harness=Harness(row.harness),
        schema=SchemaSource(row.schema_source),
        ref=row.ref,
        status=GeneratorStatus(row.status),
        spec_revision=row.spec_revision,
    )


class SqlAlchemyGeneratorBindings:
    async def of(self, db: AsyncSession, slug: str, level: Level) -> list[GeneratorBinding]:
        rows = await db.execute(
            select(ContentTypeGeneratorRecord)
            .where(ContentTypeGeneratorRecord.type_slug == slug)
            .where(ContentTypeGeneratorRecord.level == level.value)
            .order_by(ContentTypeGeneratorRecord.ref.desc())
        )
        return [_binding(row) for row in rows.scalars()]
