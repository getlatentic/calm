"""The Generators list: how each live content type can be made, and which may become default."""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.domain.generators import GeneratorBinding, GeneratorKind, GeneratorStatus


@dataclass(frozen=True)
class GeneratorRow:
    type_slug: str
    type_label: str
    binding: GeneratorBinding
    # A native pipeline never replaces another native pipeline as the default; see make_default.
    locked: bool


async def generator_rows(catalogue: ContentCatalogue, db: AsyncSession) -> list[GeneratorRow]:
    """Each live type's generators in type order, the default first at each level."""
    rows: list[GeneratorRow] = []
    for definition, _spec in await catalogue.types(db):
        if await catalogue.retired(db, definition.slug):
            continue
        bindings = await catalogue.generators_of(db, definition)
        native_default_levels = {
            binding.level
            for binding in bindings
            if binding.status is GeneratorStatus.DEFAULT
            and binding.harness is GeneratorKind.DSPY_PIPELINE
        }
        rows += [
            GeneratorRow(
                type_slug=definition.slug,
                type_label=definition.label,
                binding=binding,
                locked=binding.status is not GeneratorStatus.DEFAULT
                and binding.harness is GeneratorKind.DSPY_PIPELINE
                and binding.level in native_default_levels,
            )
            for binding in bindings
        ]
    return rows
