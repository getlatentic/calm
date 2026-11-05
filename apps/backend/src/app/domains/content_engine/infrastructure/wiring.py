"""Composition root for drafting content, whatever its type."""

from __future__ import annotations

from app.domains.artefacts.lesson_note.infrastructure.repository import SqlAlchemyLessonNotes
from app.domains.artefacts.types.post_class_review_pack.infrastructure.wiring import (
    build_engine_learner_pack,
)
from app.domains.assessments.application.item_reader import DspyItemReader
from app.domains.assessments.infrastructure.lesson_notes import ApprovedLessonNoteText
from app.domains.assessments.infrastructure.repository import ClassTestMaterials
from app.domains.content.domain.types import BuiltIn
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content_engine.application.content_destination import ContentDestination
from app.domains.content_engine.application.drafting import DraftingService
from app.domains.content_engine.application.lesson_note_destination import LessonNoteDestination
from app.domains.content_engine.application.plan_destination import PlanDestination
from app.domains.content_engine.application.plugin_checks import plugin_script_check
from app.domains.content_engine.application.slide_deck_cover import slide_deck_cover
from app.domains.content_engine.infrastructure.check_script import run_check_script
from app.domains.content_engine.infrastructure.class_test_destination import ClassTestDestination
from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent
from app.domains.content_engine.infrastructure.drafts import SqlAlchemyDrafts
from app.domains.content_engine.infrastructure.drawings import TexDrawings
from app.domains.content_engine.infrastructure.learner_context import LessonLearners
from app.domains.content_engine.infrastructure.learner_revision_note_destination import (
    LearnerRevisionNoteDestination,
)
from app.domains.content_engine.infrastructure.lessons import SqlAlchemyLessons
from app.domains.content_engine.infrastructure.planning import LessonPlanning
from app.domains.content_engine.infrastructure.revision_note_destination import (
    RevisionNoteDestination,
)


def build_drafting_service() -> DraftingService:
    content, planning = SqlAlchemyEngineContent(), LessonPlanning()
    catalogue = build_content_catalogue()
    learner_pack = build_engine_learner_pack()
    lessons = SqlAlchemyLessons()
    return DraftingService(
        catalogue=catalogue,
        drafts=SqlAlchemyDrafts(),
        lessons=lessons,
        planning=planning,
        content=content,
        destinations={
            BuiltIn.LESSON_PLAN.value: PlanDestination(planning),
            BuiltIn.LESSON_NOTE.value: LessonNoteDestination(SqlAlchemyLessonNotes()),
            BuiltIn.REVISION_NOTE.value: RevisionNoteDestination(),
            BuiltIn.CLASS_TEST.value: ClassTestDestination(
                ClassTestMaterials(), ApprovedLessonNoteText(), DspyItemReader()
            ),
        },
        engine_destination=ContentDestination(
            content,
            plugin_script_check(catalogue, lessons, run_check_script),
            {"slide-deck": slide_deck_cover(lessons)},
        ),
        drawings=TexDrawings(),
        learners=LessonLearners(learner_pack),
        learner_destinations={
            BuiltIn.REVISION_NOTE.value: LearnerRevisionNoteDestination(learner_pack)
        },
    )
