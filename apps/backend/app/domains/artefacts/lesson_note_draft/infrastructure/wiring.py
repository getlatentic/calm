"""Build the lesson-note draft service over the live model and the database."""

from app.domains.artefacts.core.infrastructure.specifications import (
    SqlAlchemyMaterialSpecifications,
)
from app.domains.artefacts.lesson_note_draft.application.draft import DraftLessonNote
from app.domains.artefacts.lesson_note_draft.application.service import (
    LessonNoteDraftService,
)
from app.domains.artefacts.lesson_note_draft.infrastructure.dspy.write_note_step import (
    DSPyNoteStepWriter,
)
from app.domains.artefacts.lesson_note_draft.infrastructure.repository import (
    SqlAlchemyLessonNoteDrafts,
)
from app.infra.dspy_lm import build_dspy_lm


def build_lesson_note_draft_service() -> LessonNoteDraftService:
    """The drafting service, over the configured language model."""
    return LessonNoteDraftService(
        SqlAlchemyLessonNoteDrafts(),
        DraftLessonNote(DSPyNoteStepWriter(lm=build_dspy_lm())),
        SqlAlchemyMaterialSpecifications(),
    )
