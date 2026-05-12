from __future__ import annotations

from enum import Enum


class ArtefactType(str, Enum):
    LESSON_PLAN = "lesson_plan"
    LESSON_NOTE = "lesson_note"
    POST_CLASS_REVIEW_PACK = "post_class_review_pack"


class ArtefactScope(str, Enum):
    CLASS_LEVEL = "class_level"
    LEARNER_LEVEL = "learner_level"


DEFAULT_ARTEFACT_TYPE: ArtefactType = ArtefactType.POST_CLASS_REVIEW_PACK
