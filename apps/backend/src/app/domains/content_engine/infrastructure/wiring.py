"""Composition root for drafting content, whatever its type."""

from __future__ import annotations

from collections.abc import Callable

from calm_materials.additions import ADDERS
from calm_materials.checks import CHECKS
from mcp.server import MCPServer

from app.domains.artefacts.lesson_note.infrastructure.repository import SqlAlchemyLessonNotes
from app.domains.artefacts.types.post_class_review_pack.infrastructure.wiring import (
    build_engine_learner_pack,
)
from app.domains.assessments.application.item_reader import DspyItemReader
from app.domains.assessments.infrastructure.lesson_notes import ApprovedLessonNoteText
from app.domains.assessments.infrastructure.repository import ClassTestMaterials
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content_engine.application.content_destination import ContentDestination
from app.domains.content_engine.application.draft_tools import DraftTools
from app.domains.content_engine.application.drafting import DraftingService
from app.domains.content_engine.application.lesson_context import LessonContext
from app.domains.content_engine.application.lesson_note_destination import LessonNoteDestination
from app.domains.content_engine.application.plan_destination import PlanDestination
from app.domains.content_engine.application.plan_review import PLAN_CHECK_TOOL, PlanReview
from app.domains.content_engine.application.plugin_tools import (
    plugin_tool_additions,
    plugin_tool_check,
)
from app.domains.content_engine.application.save_tools import SaveTools
from app.domains.content_engine.infrastructure.class_test_destination import ClassTestDestination
from app.domains.content_engine.infrastructure.class_test_reading import (
    SECOND_READING_TOOL,
    SecondReading,
)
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
from app.domains.content_engine.infrastructure.tool_calls import tool_caller
from app.domains.content_engine.infrastructure.tool_destination import ToolDestination


def build_draft_tools() -> DraftTools:
    reading = SecondReading(lambda: DspyItemReader(), ApprovedLessonNoteText())
    plan = PlanReview(LessonPlanning())
    return DraftTools(
        SqlAlchemyDrafts(),
        SqlAlchemyLessons(),
        CHECKS,
        ADDERS,
        {
            SECOND_READING_TOOL: reading.faults,
            PLAN_CHECK_TOOL: plan.faults,
            "check_revision_note_pack": RevisionNoteDestination().faults,
            "check_learner_revision_note": LearnerRevisionNoteDestination(
                build_engine_learner_pack()
            ).faults,
        },
    )


def build_save_tools() -> SaveTools:
    """The saving tools a plugin names: each stores a finished draft where the app keeps it."""
    catalogue = build_content_catalogue()
    return SaveTools(
        SqlAlchemyDrafts(),
        catalogue.revision,
        {
            "save_lesson_plan": PlanDestination(LessonPlanning()),
            "save_lesson_note": LessonNoteDestination(SqlAlchemyLessonNotes()),
            "save_revision_note": RevisionNoteDestination(),
            "save_learner_revision_note": LearnerRevisionNoteDestination(
                build_engine_learner_pack()
            ),
            "save_class_test": ClassTestDestination(ClassTestMaterials()),
        },
    )


def build_drafting_service(own_mcp_server: Callable[[], MCPServer]) -> DraftingService:
    """``own_mcp_server`` is the server a plugin's link to ``/mcp`` reaches inside this process."""
    content, planning = SqlAlchemyEngineContent(), LessonPlanning()
    catalogue = build_content_catalogue()
    lessons = SqlAlchemyLessons()
    call = tool_caller(own_mcp_server)
    return DraftingService(
        catalogue=catalogue,
        drafts=SqlAlchemyDrafts(),
        lessons=lessons,
        planning=planning,
        content=content,
        as_content=ContentDestination(content, plugin_tool_additions(LessonContext(lessons), call)),
        saved_by=lambda ref, tool: ToolDestination(call, ref, tool),
        scripted_check=plugin_tool_check(catalogue, LessonContext(lessons), call),
        drawings=TexDrawings(),
        learners=LessonLearners(build_engine_learner_pack()),
    )
