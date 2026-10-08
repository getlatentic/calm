"""What a plugin's spec must keep for the type it adds a generator to."""

from __future__ import annotations

import json
from functools import cache
from pathlib import Path

from app.domains.artefacts.core.domain.part_fields import PartField
from app.domains.artefacts.core.domain.parts import Unit
from app.domains.artefacts.core.domain.specification import ContentSpecification
from app.domains.artefacts.core.domain.types import ArtefactScope
from app.shared.json_types import JsonValue

#: Types that accept a plugin's generator. A type is added here with the destination that
#: stores what a generator writes and the test that holds a generator to it.
TAKES_GENERATORS = frozenset({"lesson-plan", "lesson-note", "class-test"})

_SCHEMAS = ("unit", "parts", "lesson_parts")
#: Types whose consumers read the stored shape part by part, so a generator keeps its schemas.
_KEEPS_SCHEMAS = frozenset({"lesson-plan"})


@cache
def class_test_parts() -> list[JsonValue]:
    """The part a class-test generator writes: the fields grading and the learner state read."""
    path = Path(__file__).parents[1] / "class_test_parts.json"
    records = json.loads(path.read_text(encoding="utf-8"))
    return [PartField.from_record(record).to_record() for record in records]


def refuse_unfit_spec(slug: str, own: ContentSpecification, plugin: ContentSpecification) -> None:
    """Refuse a plugin spec the type's stored shape cannot take.

    A generator may change the writing skills and the requirements, and the engine builds class
    level only. A lesson plan is read part by part, so its generator keeps its unit and part
    schemas. A lesson note is read as markdown for each plan step, so its generator writes
    parts for each step in any fields: they are set down as markdown when it is saved.
    """
    if slug not in TAKES_GENERATORS:
        raise ValueError(f"{slug} takes no generator from a plugin")
    if plugin.levels != frozenset({ArtefactScope.CLASS_LEVEL}):
        raise ValueError(f"a generator of {slug} builds class level only")
    if slug == "class-test":
        if plugin.unit is not Unit.LESSON_OBJECTIVE or plugin.lesson_parts:
            raise ValueError(f"a generator of {slug} writes one part for each lesson objective")
        if (
            [f.to_record() for f in plugin.parts.fields] != class_test_parts()
            if plugin.parts
            else True
        ):
            raise ValueError(f"a generator of {slug} keeps the question fields grading reads")
        return
    if slug in _KEEPS_SCHEMAS:
        own_record, plugin_record = own.to_record(), plugin.to_record()
        changed = [name for name in _SCHEMAS if own_record[name] != plugin_record[name]]
        if changed:
            raise ValueError(f"a generator of {slug} keeps the type's {', '.join(changed)}")
        return
    if plugin.unit is not Unit.PLAN_STEP or plugin.parts is None or plugin.lesson_parts:
        raise ValueError(f"a generator of {slug} writes one part for each plan step")
