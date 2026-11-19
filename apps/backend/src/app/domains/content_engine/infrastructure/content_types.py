"""The content catalogue, as drafting reads it: the registered types, their specs and skills."""

from __future__ import annotations

from calm.drafts.draft import DraftError
from calm.json_types import JsonObject
from calm.plugins.content_types import ContentTypeDefinition, Level
from calm.specification.specification import ContentSpecification
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.application.errors import ContentError
from app.domains.content.domain.generators import GeneratorKind


class CatalogueTypes:
    """The catalogue, read through one session; a lookup that finds nothing is a ``DraftError``."""

    def __init__(self, catalogue: ContentCatalogue, db: AsyncSession) -> None:
        self._catalogue = catalogue
        self._db = db

    async def type(self, slug: str) -> ContentTypeDefinition:
        try:
            return await self._catalogue.type(self._db, slug)
        except ContentError as error:
            raise DraftError(f"there is no content type {slug!r}") from error

    async def retired(self, slug: str) -> bool:
        return await self._catalogue.retired(self._db, slug)

    async def drafting_spec(
        self, slug: str, level: Level, generator: str | None
    ) -> ContentSpecification:
        try:
            return await self._catalogue.drafting_spec(self._db, slug, level, generator)
        except ContentError as error:
            raise DraftError(error.detail) from error

    async def revision(self, slug: str, revision: int) -> ContentSpecification:
        try:
            return await self._catalogue.revision(self._db, slug, revision)
        except ContentError as error:
            raise DraftError(error.detail) from error

    async def current(self, slug: str) -> ContentSpecification | None:
        try:
            return await self._catalogue.current(self._db, slug)
        except ContentError:
            return None

    async def skills_for_writer(self, spec: ContentSpecification) -> list[JsonObject]:
        return [skill.for_writer() for skill in await self._catalogue.skills_of(self._db, spec)]

    async def provenance(self, definition: ContentTypeDefinition, revision: int) -> JsonObject:
        binding = await self._catalogue.generator_of_spec(self._db, definition, revision)
        return binding.provenance()

    async def drafted_by_engine(self, definition: ContentTypeDefinition) -> bool:
        try:
            binding = await self._catalogue.generator(self._db, definition, Level.CLASS)
        except ContentError:
            return False
        return binding.harness is GeneratorKind.ENGINE
