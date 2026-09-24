"""The content types the API names, and the artefact kind each is stored as."""

from __future__ import annotations

from enum import Enum

from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType


class ContentType(str, Enum):
    REVISION_PACK = "revision-pack"
    CLASS_TEST = "class-test"
    LESSON_NOTE = "lesson-note"
    LESSON_PLAN = "lesson-plan"

    @property
    def stored_as(self) -> ArtefactType:
        """The artefact kind content of this type is stored as."""
        return _STORED[self]

    @classmethod
    def of(cls, stored: str) -> ContentType:
        """The content type a stored artefact kind is."""
        for content_type, kind in _STORED.items():
            if kind.value == stored:
                return content_type
        raise ValueError(f"not_content:{stored}")


_STORED = {
    ContentType.REVISION_PACK: ArtefactType.POST_CLASS_REVIEW_PACK,
    ContentType.CLASS_TEST: ArtefactType.DIAGNOSTIC,
    ContentType.LESSON_NOTE: ArtefactType.LESSON_NOTE,
    ContentType.LESSON_PLAN: ArtefactType.LESSON_PLAN,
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
