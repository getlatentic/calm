"""The material types and the revisions of each type's spec."""

from __future__ import annotations

from collections.abc import Mapping

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.application.specifications import MaterialSpecifications
from app.domains.artefacts.core.domain.specification import MaterialSpecification
from app.domains.materials.application.errors import MaterialError
from app.domains.materials.domain.types import MaterialType


class MaterialCatalogue:
    """Reads and adds spec revisions. A revision is added, never edited."""

    def __init__(self, specifications: MaterialSpecifications) -> None:
        self._specifications = specifications

    async def types(self, db: AsyncSession) -> list[tuple[MaterialType, MaterialSpecification]]:
        """Every type with its current spec."""
        current = await self._specifications.all_current(db)
        return [(MaterialType.of(spec.kind.value), spec) for spec in current]

    async def current(self, db: AsyncSession, type: MaterialType) -> MaterialSpecification:
        try:
            return await self._specifications.current(db, type.stored_as)
        except LookupError as error:
            raise MaterialError(404, str(error)) from error

    async def history(self, db: AsyncSession, type: MaterialType) -> list[MaterialSpecification]:
        return await self._specifications.history(db, type.stored_as)

    async def revision(
        self, db: AsyncSession, type: MaterialType, revision: int
    ) -> MaterialSpecification:
        try:
            return await self._specifications.revision(db, type.stored_as, revision)
        except LookupError as error:
            raise MaterialError(404, str(error)) from error

    async def add(
        self,
        db: AsyncSession,
        type: MaterialType,
        fields: Mapping[str, object],
        created_by: str | None,
    ) -> MaterialSpecification:
        """Store the fields as the type's next spec revision, if they form a valid spec."""
        try:
            specification = MaterialSpecification.from_record(
                {**fields, "kind": type.stored_as.value, "revision": 0}
            )
        except (KeyError, TypeError, ValueError) as error:
            raise MaterialError(422, f"invalid_spec:{error}") from error
        return await self._specifications.add_revision(db, specification, created_by)
