"""What a plugin's spec must keep for the type it adds a generator to."""

from __future__ import annotations

from app.domains.artefacts.core.domain.specification import ContentSpecification
from app.domains.artefacts.core.domain.types import ArtefactScope

#: Types that accept a plugin's generator. A type is added here with the destination that
#: stores what a generator writes and the test that holds a generator to it.
TAKES_GENERATORS = frozenset({"lesson-plan"})

_SCHEMAS = ("unit", "parts", "lesson_parts")


def refuse_unfit_spec(slug: str, own: ContentSpecification, plugin: ContentSpecification) -> None:
    """Refuse a plugin spec the type's stored shape cannot take.

    A generator may change the writing skills and the requirements. The unit and part schemas
    are what consumers read, so they stay the type's own, and the engine builds class level only.
    """
    if slug not in TAKES_GENERATORS:
        raise ValueError(f"{slug} takes no generator from a plugin")
    if plugin.levels != frozenset({ArtefactScope.CLASS_LEVEL}):
        raise ValueError(f"a generator of {slug} builds class level only")
    own_record, plugin_record = own.to_record(), plugin.to_record()
    changed = [name for name in _SCHEMAS if own_record[name] != plugin_record[name]]
    if changed:
        raise ValueError(f"a generator of {slug} keeps the type's {', '.join(changed)}")
