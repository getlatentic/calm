"""A draft: content of one type being built for one lesson, one checked part per unit.

A part is stored only once it matches the spec's part schema, and a draft is submitted only
once every unit has a part, so submitted content always has the shape its spec declares.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from enum import Enum

from app.domains.artefacts.core.domain.parts import PartInvalidError, PartSchema, Unit
from app.domains.content_engine.domain.lesson import LessonUnit
from app.shared.json_types import JsonObject


class DraftStatus(str, Enum):
    OPEN = "open"
    SUBMITTED = "submitted"


class DraftError(ValueError):
    """A request the draft refuses; the message says what to do instead."""


@dataclass
class Draft:
    draft_id: str
    #: The slug of the type being built.
    type: str
    kind: str
    spec_revision: int
    plan_version_id: str
    unit: Unit
    units: tuple[LessonUnit, ...]
    #: The part for each unit that has one, by unit ID.
    parts: dict[str, JsonObject] = field(default_factory=dict)
    status: DraftStatus = DraftStatus.OPEN
    #: The content the draft revises, or the content it became once submitted.
    content_id: str | None = None
    #: Who started it; only they work on it.
    created_by: str = ""

    def put(self, unit_id: str, part: object, schema: PartSchema, *, replace: bool) -> JsonObject:
        """Store the unit's part, checked against ``schema``. Returns the part as stored."""
        self._refuse_if_submitted()
        if unit_id not in self.unit_ids():
            raise DraftError(
                f"unknown unit {unit_id!r}; the units are: {', '.join(self.unit_ids())}"
            )
        if replace and unit_id not in self.parts:
            raise DraftError(f"unit {unit_id!r} has no part yet; add it with add_part")
        if not replace and unit_id in self.parts:
            raise DraftError(f"unit {unit_id!r} already has a part; change it with revise_part")
        try:
            stored = schema.validate(part)
        except PartInvalidError as error:
            raise DraftError(f"the part does not match the schema: {error}") from error
        self.parts[unit_id] = stored
        return stored

    def unit_ids(self) -> list[str]:
        return [unit.unit_id for unit in self.units]

    def missing(self) -> list[str]:
        """The units still without a part, in order."""
        return [unit_id for unit_id in self.unit_ids() if unit_id not in self.parts]

    def manifest(self) -> JsonObject:
        """The content the draft becomes: every unit's part, in the lesson's order."""
        missing = self.missing()
        if missing:
            raise DraftError(f"every unit needs a part first; missing: {', '.join(missing)}")
        return {
            "content_type": self.type,
            "plan_version_id": self.plan_version_id,
            "unit": self.unit.value,
            "sections": [
                {"unit_id": unit.unit_id, "label": unit.label, "part": self.parts[unit.unit_id]}
                for unit in self.units
            ],
        }

    def submit(self) -> JsonObject:
        """Close the draft. Returns the manifest to store."""
        self._refuse_if_submitted()
        manifest = self.manifest()
        self.status = DraftStatus.SUBMITTED
        return manifest

    def _refuse_if_submitted(self) -> None:
        if self.status is DraftStatus.SUBMITTED:
            raise DraftError(f"draft {self.draft_id} is already submitted as {self.content_id}")


def parts_of(manifest: JsonObject) -> dict[str, JsonObject]:
    """The parts of stored engine content, by unit ID, to reopen it as a draft."""
    sections = manifest.get("sections")
    if not isinstance(sections, list):
        raise DraftError("the content has no sections to revise")
    parts: dict[str, JsonObject] = {}
    for section in sections:
        if isinstance(section, dict) and isinstance(section.get("part"), dict):
            parts[str(section["unit_id"])] = section["part"]
    return parts
