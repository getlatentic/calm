"""The registered content types and the revisions of each type's spec."""

from __future__ import annotations

from collections.abc import Mapping

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.application.specifications import ContentSpecifications
from app.domains.artefacts.core.domain.specification import ContentSpecification
from app.domains.content.application.errors import ContentError
from app.domains.content.application.generator_store import GeneratorBindings
from app.domains.content.application.plugin_store import PluginStore
from app.domains.content.application.skill_library import SkillLibrary
from app.domains.content.application.type_registry import ContentTypes
from app.domains.content.domain.generators import (
    GeneratorBinding,
    GeneratorStatus,
    Harness,
    SchemaSource,
)
from app.domains.content.domain.plugins import PluginFiles
from app.domains.content.domain.skills import Skill
from app.domains.content.domain.types import Audience, ContentTypeDefinition, Engine, Level


class ContentCatalogue:
    """Reads the types, and reads and adds spec revisions. A revision is added, never edited.

    A spec may pin skills; it is stored only when every skill it pins is in ``skills``.
    """

    def __init__(
        self,
        types: ContentTypes,
        specifications: ContentSpecifications,
        skills: SkillLibrary,
        plugins: PluginStore,
        generators: GeneratorBindings,
    ) -> None:
        self._types = types
        self._specifications = specifications
        self.skills = skills
        self._plugins = plugins
        self._generators = generators

    async def skills_of(self, db: AsyncSession, spec: ContentSpecification) -> list[Skill]:
        """The skills a spec is written with, each at the revision it pins."""
        return await self.skills.pinned(db, spec.skills)

    async def type(self, db: AsyncSession, slug: str) -> ContentTypeDefinition:
        found = await self._types.get(db, slug)
        if found is None:
            raise ContentError(404, f"unknown_content_type:{slug}")
        return found

    async def retired(self, db: AsyncSession, slug: str) -> bool:
        """Whether the plugin that added the type has been removed: no new drafts of it."""
        plugin = await self._plugins.of_type(db, slug)
        return plugin is not None and not plugin.installed

    async def plugin_files(
        self, db: AsyncSession, slug: str, spec_revision: int
    ) -> PluginFiles | None:
        """The files of the plugin that made the type's spec revision, when a plugin did."""
        return await self._plugins.files_for(db, slug, spec_revision)

    async def generator(
        self,
        db: AsyncSession,
        definition: ContentTypeDefinition,
        level: Level,
        pin: str | None = None,
    ) -> GeneratorBinding:
        """The generator that makes the type's content: the pinned one, else the default.

        An engine type needs no row: its generator is the engine, building from the type's
        current spec.
        """
        registered = await self._generators.of(db, definition.slug, level)
        if pin is not None:
            chosen = [
                b for b in registered if b.ref == pin and b.status is not GeneratorStatus.RETIRED
            ]
            if not chosen:
                raise ContentError(422, f"unknown_generator:{definition.slug}:{pin}")
            return chosen[0]
        defaults = [b for b in registered if b.status is GeneratorStatus.DEFAULT]
        if defaults:
            return defaults[0]
        if definition.engine is Engine.MCP:
            spec = await self.current(db, definition.slug)
            return GeneratorBinding(
                type_slug=definition.slug,
                level=level,
                harness=Harness.ENGINE,
                schema=SchemaSource.SPEC,
                ref=definition.slug,
                status=GeneratorStatus.DEFAULT,
                spec_revision=spec.revision,
            )
        raise ContentError(422, f"no_generator:{definition.slug}:{level.value}")

    async def exists(self, db: AsyncSession, slug: str) -> bool:
        return await self._types.get(db, slug) is not None

    async def type_of_kind(self, db: AsyncSession, kind: str) -> ContentTypeDefinition:
        found = await self._types.by_kind(db, kind)
        if found is None:
            raise ContentError(404, f"unknown_content_kind:{kind}")
        return found

    async def types(
        self, db: AsyncSession
    ) -> list[tuple[ContentTypeDefinition, ContentSpecification]]:
        """Every type with its current spec, in position order."""
        current = {spec.kind: spec for spec in await self._specifications.all_current(db)}
        return [
            (definition, current[definition.kind])
            for definition in await self._types.all(db)
            if definition.kind in current
        ]

    async def current(self, db: AsyncSession, slug: str) -> ContentSpecification:
        definition = await self.type(db, slug)
        try:
            return await self._specifications.current(db, definition.kind)
        except LookupError as error:
            raise ContentError(404, str(error)) from error

    async def history(self, db: AsyncSession, slug: str) -> list[ContentSpecification]:
        return await self._specifications.history(db, (await self.type(db, slug)).kind)

    async def revision(self, db: AsyncSession, slug: str, revision: int) -> ContentSpecification:
        definition = await self.type(db, slug)
        try:
            return await self._specifications.revision(db, definition.kind, revision)
        except LookupError as error:
            raise ContentError(404, str(error)) from error

    async def register(
        self,
        db: AsyncSession,
        *,
        slug: str,
        label: str,
        audience: Audience,
        made_from_a_plan_version: bool,
        spec_fields: Mapping[str, object],
        created_by: str | None,
    ) -> tuple[ContentTypeDefinition, ContentSpecification]:
        """Register an engine type with its first spec. It can be generated at once."""
        kind = ContentTypeDefinition.kind_for(slug)
        if await self._types.get(db, slug) is not None or await self._types.by_kind(db, kind):
            raise ContentError(409, f"content_type_exists:{slug}")
        try:
            definition = ContentTypeDefinition(
                slug=slug,
                kind=kind,
                label=label,
                audience=audience,
                engine=Engine.MCP,
                made_from_a_plan_version=made_from_a_plan_version,
                position=0,
            )
        except ValueError as error:
            raise ContentError(422, f"invalid_content_type:{error}") from error
        specification = specification_for(definition, {**spec_fields, "kind": kind, "revision": 0})
        await self.skills_of(db, specification)
        await self._types.add(db, definition, created_by)
        stored = await self._specifications.add_revision(db, specification, created_by)
        return await self.type(db, slug), stored

    async def add(
        self,
        db: AsyncSession,
        slug: str,
        fields: Mapping[str, object],
        created_by: str | None,
    ) -> ContentSpecification:
        """Store the fields as the type's next spec revision, if they form a valid spec."""
        definition = await self.type(db, slug)
        specification = specification_for(
            definition, {**fields, "kind": definition.kind, "revision": 0}
        )
        await self.skills_of(db, specification)
        return await self._specifications.add_revision(db, specification, created_by)


def specification_for(
    definition: ContentTypeDefinition, record: Mapping[str, object]
) -> ContentSpecification:
    """The spec ``record`` describes, if it is valid and fits the type."""
    try:
        specification = ContentSpecification.from_record(record)
        definition.check(specification)
    except (KeyError, TypeError, ValueError) as error:
        raise ContentError(422, f"invalid_spec:{error}") from error
    return specification
