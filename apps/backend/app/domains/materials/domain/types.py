"""The material types the API names, and the artefact kind each is stored as."""

from __future__ import annotations

from enum import Enum

from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType


class MaterialType(str, Enum):
    REVISION_PACK = "revision-pack"
    CLASS_TEST = "class-test"
    LESSON_NOTE_DRAFT = "lesson-note-draft"

    @property
    def stored_as(self) -> ArtefactType:
        """The artefact kind a material of this type is stored as."""
        return _STORED[self]

    @classmethod
    def of(cls, stored: str) -> MaterialType:
        """The material type a stored artefact kind is."""
        for material_type, kind in _STORED.items():
            if kind.value == stored:
                return material_type
        raise ValueError(f"not_a_material:{stored}")


_STORED = {
    MaterialType.REVISION_PACK: ArtefactType.POST_CLASS_REVIEW_PACK,
    MaterialType.CLASS_TEST: ArtefactType.DIAGNOSTIC,
    MaterialType.LESSON_NOTE_DRAFT: ArtefactType.LESSON_NOTE_DRAFT,
}


class Level(str, Enum):
    CLASS = "class"
    LEARNER = "learner"

    @property
    def stored_as(self) -> ArtefactScope:
        return ArtefactScope.CLASS_LEVEL if self is Level.CLASS else ArtefactScope.LEARNER_LEVEL

    @classmethod
    def of(cls, scope: str) -> Level:
        return Level.CLASS if scope == ArtefactScope.CLASS_LEVEL.value else Level.LEARNER
