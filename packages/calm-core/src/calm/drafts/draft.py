"""A draft: content of one type being written for one lesson, one checked part per unit.

A part is stored only once it matches the spec's schema for its unit, and a draft is saved
only once every unit has a part, so what is saved always has the shape its spec declares.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum

from calm.drafts.item_ids import ItemIds, fits, ids_for, shown, shown_path
from calm.drafts.lesson import LessonUnit
from calm.drafts.part_writing import PartRefusedError, revised, written
from calm.json_types import JsonObject, JsonValue
from calm.specification.parts import Unit
from calm.specification.specification import ContentSpecification


class DraftStatus(str, Enum):
    OPEN = "open"
    SUBMITTED = "submitted"


class DraftError(ValueError):
    """A request the draft refuses; the message says what to do instead."""


@dataclass
class Draft:
    draft_id: str
    #: The slug of the type being written.
    type: str
    kind: str
    spec_revision: int
    #: What it is made from: a frozen plan version, or else a lesson period.
    plan_version_id: str | None
    session_id: str | None
    unit: Unit
    units: tuple[LessonUnit, ...]
    #: A document the draft is written from, such as a teacher's own plan.
    source: str = ""
    #: The part for each unit that has one, by unit ID.
    parts: dict[str, JsonObject] = field(default_factory=dict)
    status: DraftStatus = DraftStatus.OPEN
    #: What the draft is saved as: the content it revises, or what it became once submitted.
    saved_as: str | None = None
    #: Who started it; only they work on it.
    created_by: str = ""
    #: The teacher whose work it is, recorded as the author of what it saves.
    author: str | None = None
    #: The learner a draft adapts the lesson's content to; none for class content.
    student_id: str | None = None
    #: The version of the content it revises that it was opened from.
    based_on: int | None = None
    #: The chat whose message opened it, recorded on the version it saves.
    made_in: str | None = None
    #: The IDs a writer names each part's list items by, by unit ID (``ItemIds`` records).
    item_ids: dict[str, JsonObject] = field(default_factory=dict)

    def put(
        self,
        unit_id: str,
        part: object,
        spec: ContentSpecification,
        *,
        replace: bool,
        formulas: bool = True,
    ) -> JsonObject:
        """Store the unit's part, checked against its schema. Returns it as the writer sees it.

        To ``replace`` a part, ``part`` holds only what changes, naming list items by their IDs:
        it is merged into the part stored, and the result is checked whole (``part_writing``).
        """
        self._refuse_if_submitted()
        unit = self._unit(unit_id)
        if replace and unit_id not in self.parts:
            raise DraftError(f"unit {unit_id!r} has no part yet; add it with add_part")
        if not replace and unit_id in self.parts:
            raise DraftError(f"unit {unit_id!r} already has a part; change it with revise_part")
        try:
            schema = spec.schema_for(unit.unit)
            if replace:
                ids = self.ids_of(unit_id)
                stored, ids = revised(schema, self.parts[unit_id], ids, part, formulas=formulas)
            else:
                stored, ids = written(schema, part, formulas=formulas)
        except (ValueError, PartRefusedError) as error:
            raise DraftError(str(error)) from error
        self.parts[unit_id] = stored
        self.item_ids[unit_id] = ids.to_record()
        return self.shown_part(unit_id)

    def ids_of(self, unit_id: str) -> ItemIds:
        """The IDs of the unit's list items: as kept, or given now to a part that has none."""
        part = self.parts[unit_id]
        record = self.item_ids.get(unit_id)
        kept = ItemIds.from_record(record) if record is not None else None
        if kept is not None and fits(part, kept.tree):
            return kept
        fresh = ids_for(part)
        return ItemIds(fresh.tree, max(fresh.next, kept.next if kept else 1))

    def shown_part(self, unit_id: str) -> JsonObject:
        """The unit's part as a writer sees it, each list keyed by its items' IDs."""
        part = shown(self.parts[unit_id], self.ids_of(unit_id).tree)
        return part if isinstance(part, dict) else {}

    def shown_parts(self) -> dict[str, JsonObject]:
        return {unit_id: self.shown_part(unit_id) for unit_id in self.parts}

    def shown_path(self, unit_id: str, path: str) -> str:
        """A path into the unit's stored part, named as a writer names it."""
        return shown_path(path, self.ids_of(unit_id).tree)

    def _unit(self, unit_id: str) -> LessonUnit:
        for unit in self.units:
            if unit.unit_id == unit_id:
                return unit
        raise DraftError(f"unknown unit {unit_id!r}; the units are: {', '.join(self.unit_ids())}")

    def unit_ids(self) -> list[str]:
        return [unit.unit_id for unit in self.units]

    def missing(self) -> list[str]:
        """The units still without a part, in order."""
        return [unit_id for unit_id in self.unit_ids() if unit_id not in self.parts]

    def written(self) -> list[tuple[LessonUnit, JsonObject]]:
        """Each unit that has a part, with it, in order."""
        return [
            (unit, self.parts[unit.unit_id]) for unit in self.units if unit.unit_id in self.parts
        ]

    def sections(self) -> list[JsonValue]:
        """The parts written so far, one section per unit, in the lesson's order."""
        return [
            {"unit_id": unit.unit_id, "unit": unit.unit.value, "label": unit.label, "part": part}
            for unit, part in self.written()
        ]

    def refuse_if_incomplete(self) -> None:
        missing = self.missing()
        if missing:
            raise DraftError(f"every unit needs a part first; missing: {', '.join(missing)}")

    def submitted(self, saved_as: str) -> None:
        """Close the draft as saved."""
        self._refuse_if_submitted()
        self.refuse_if_incomplete()
        self.status = DraftStatus.SUBMITTED
        self.saved_as = saved_as

    def _refuse_if_submitted(self) -> None:
        if self.status is DraftStatus.SUBMITTED:
            raise DraftError(f"draft {self.draft_id} is already saved as {self.saved_as}")


def parts_of(manifest: JsonObject) -> dict[str, JsonObject]:
    """The parts of stored engine content, by unit ID, to reopen it as a draft."""
    sections = manifest.get("sections")
    if not isinstance(sections, list):
        raise DraftError("the content has no sections to revise")
    parts: dict[str, JsonObject] = {}
    for section in sections:
        part = section.get("part") if isinstance(section, dict) else None
        if isinstance(section, dict) and isinstance(part, dict):
            parts[str(section.get("unit_id"))] = part
    return parts
