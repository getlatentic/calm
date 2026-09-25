"""The content types and the revisions of each type's spec."""

from __future__ import annotations

from collections.abc import Mapping

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.application.specifications import ContentSpecifications
from app.domains.artefacts.core.domain.specification import ContentSpecification
from app.domains.content.application.errors import ContentError
from app.domains.content.domain.types import ContentType


class ContentCatalogue:
    """Reads and adds spec revisions. A revision is added, never edited."""

    def __init__(self, specifications: ContentSpecifications) -> None:
        self._specifications = specifications

    async def types(self, db: AsyncSession) -> list[tuple[ContentType, ContentSpecification]]:
        """Every type with its current spec, in the order a lesson makes them."""
        current = await self._specifications.all_current(db)
        typed = [(ContentType.of(spec.kind.value), spec) for spec in current]
        return sorted(typed, key=lambda pair: list(ContentType).index(pair[0]))

    async def current(self, db: AsyncSession, type: ContentType) -> ContentSpecification:
        try:
            return await self._specifications.current(db, type.stored_as)
        except LookupError as error:
            raise ContentError(404, str(error)) from error

    async def history(self, db: AsyncSession, type: ContentType) -> list[ContentSpecification]:
        return await self._specifications.history(db, type.stored_as)

    async def revision(
        self, db: AsyncSession, type: ContentType, revision: int
    ) -> ContentSpecification:
        try:
            return await self._specifications.revision(db, type.stored_as, revision)
        except LookupError as error:
            raise ContentError(404, str(error)) from error

    async def add(
        self,
        db: AsyncSession,
        type: ContentType,
        fields: Mapping[str, object],
        created_by: str | None,
    ) -> ContentSpecification:
        """Store the fields as the type's next spec revision, if they form a valid spec."""
        try:
            specification = ContentSpecification.from_record(
                {**fields, "kind": type.stored_as.value, "revision": 0}
            )
        except (KeyError, TypeError, ValueError) as error:
            raise ContentError(422, f"invalid_spec:{error}") from error
        return await self._specifications.add_revision(db, specification, created_by)
