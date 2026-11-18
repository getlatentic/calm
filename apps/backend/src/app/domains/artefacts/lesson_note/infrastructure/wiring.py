"""Build the lesson note service over the live model and the database."""

from calm.lesson_note.draft import DraftLessonNote
from calm_dspy.lesson_note.write_note_step import (
    DSPyNoteStepWriter,
)
from calm_dspy.models.lm import build_dspy_lm

from app.domains.artefacts.core.infrastructure.specifications import (
    SqlAlchemyContentSpecifications,
)
from app.domains.artefacts.lesson_note.application.service import LessonNoteService
from app.domains.artefacts.lesson_note.infrastructure.repository import SqlAlchemyLessonNotes


def build_lesson_note_service() -> LessonNoteService:
    """The lesson note service, drafting over the configured language model."""
    return LessonNoteService(
        SqlAlchemyLessonNotes(),
        DraftLessonNote(DSPyNoteStepWriter(lm=build_dspy_lm())),
        SqlAlchemyContentSpecifications(),
    )
