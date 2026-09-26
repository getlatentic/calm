"""The content types the API names: who each is for, and the artefact kind each is stored as."""

from __future__ import annotations

from enum import Enum

from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType


class Audience(str, Enum):
    """Teaching content is for the teacher; learning material is for learners."""

    TEACHER = "teacher"
    LEARNER = "learner"


class ContentType(str, Enum):
    """In the order a lesson makes them: plan, note, class test, revision note."""

    LESSON_PLAN = "lesson-plan"
    LESSON_NOTE = "lesson-note"
    CLASS_TEST = "class-test"
    REVISION_NOTE = "revision-note"

    @property
    def label(self) -> str:
        """What a person calls it."""
        return _LABEL[self]

    @property
    def audience(self) -> Audience:
        return _AUDIENCE[self]

    @property
    def made_from_a_plan_version(self) -> bool:
        """Whether a frozen plan version generates it; a lesson plan is made from its lesson."""
        return self is not ContentType.LESSON_PLAN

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
    ContentType.REVISION_NOTE: ArtefactType.POST_CLASS_REVIEW_PACK,
    ContentType.CLASS_TEST: ArtefactType.DIAGNOSTIC,
    ContentType.LESSON_NOTE: ArtefactType.LESSON_NOTE,
    ContentType.LESSON_PLAN: ArtefactType.LESSON_PLAN,
}


_LABEL = {
    ContentType.REVISION_NOTE: "Revision note",
    ContentType.CLASS_TEST: "Class test",
    ContentType.LESSON_NOTE: "Lesson note",
    ContentType.LESSON_PLAN: "Lesson plan",
}

_AUDIENCE = {
    ContentType.REVISION_NOTE: Audience.LEARNER,
    ContentType.CLASS_TEST: Audience.LEARNER,
    ContentType.LESSON_NOTE: Audience.TEACHER,
    ContentType.LESSON_PLAN: Audience.TEACHER,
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
