"""Composition root for drafting content, whatever its type."""

from __future__ import annotations

from collections.abc import Callable

from calm_materials.additions import ADDERS
from calm_materials.checks import CHECKS
from mcp.server import MCPServer
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.lesson_note.infrastructure.repository import SqlAlchemyLessonNotes
from app.domains.artefacts.types.post_class_review_pack.infrastructure.wiring import (
    build_engine_learner_pack,
)
from app.domains.assessments.application.item_reader import DspyItemReader
from app.domains.assessments.infrastructure.lesson_notes import ApprovedLessonNoteText
from app.domains.assessments.infrastructure.repository import ClassTestMaterials
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content_engine.application.content_destination import ContentDestination
from app.domains.content_engine.application.draft_tools import DraftTools, Review
from app.domains.content_engine.application.drafting import DraftingService
from app.domains.content_engine.application.drafting_ports import Destination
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
from app.domains.content_engine.infrastructure.content_types import CatalogueTypes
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
from app.domains.content_engine.mcp.draft_tools import DraftToolSet
from app.domains.content_engine.mcp.save_tools import SaveToolSet


def build_draft_tools() -> DraftToolSet:
    """The check and adding tools a plugin can name, each working over one session."""
    learner_packs = build_engine_learner_pack()

    def reviews(db: AsyncSession) -> dict[str, Review]:
        return {
            SECOND_READING_TOOL: SecondReading(
                db, lambda: DspyItemReader(), ApprovedLessonNoteText()
            ).faults,
            PLAN_CHECK_TOOL: PlanReview(LessonPlanning(db)).faults,
            "check_revision_note_pack": RevisionNoteDestination(db).faults,
            "check_learner_revision_note": LearnerRevisionNoteDestination(db, learner_packs).faults,
        }

    def over(db: AsyncSession) -> DraftTools:
        return DraftTools(SqlAlchemyDrafts(db), SqlAlchemyLessons(db), CHECKS, ADDERS, reviews(db))

    return DraftToolSet(
        check_tools=tuple(sorted({*CHECKS, *REVIEW_TOOLS})),
        add_tools=tuple(sorted(ADDERS)),
        over=over,
    )


#: The check tools that read more than the draft: the lesson in the database, or a model.
REVIEW_TOOLS = (
    SECOND_READING_TOOL,
    PLAN_CHECK_TOOL,
    "check_revision_note_pack",
    "check_learner_revision_note",
)

#: The saving tools a plugin can name under ``saves``.
SAVE_TOOLS = (
    "save_lesson_plan",
    "save_lesson_note",
    "save_revision_note",
    "save_learner_revision_note",
    "save_class_test",
)


def build_save_tools() -> SaveToolSet:
    """The saving tools a plugin names: each stores a finished draft where the app keeps it."""
    catalogue = build_content_catalogue()
    learner_packs = build_engine_learner_pack()

    def over(db: AsyncSession) -> SaveTools:
        saves: dict[str, Destination] = {
            "save_lesson_plan": PlanDestination(LessonPlanning(db)),
            "save_lesson_note": LessonNoteDestination(SqlAlchemyLessonNotes(), db),
            "save_revision_note": RevisionNoteDestination(db),
            "save_learner_revision_note": LearnerRevisionNoteDestination(db, learner_packs),
            "save_class_test": ClassTestDestination(db, ClassTestMaterials()),
        }
        return SaveTools(SqlAlchemyDrafts(db), CatalogueTypes(catalogue, db).revision, saves)

    return SaveToolSet(names=SAVE_TOOLS, over=over)


def build_drafting_service(
    own_mcp_server: Callable[[], MCPServer],
) -> Callable[[AsyncSession], DraftingService]:
    """Drafting over one session.

    ``own_mcp_server`` is the server a plugin's link to ``/mcp`` reaches inside this process.
    """
    catalogue = build_content_catalogue()
    learner_packs = build_engine_learner_pack()
    call = tool_caller(own_mcp_server)

    def over(db: AsyncSession) -> DraftingService:
        content, lessons = SqlAlchemyEngineContent(db), SqlAlchemyLessons(db)
        types = CatalogueTypes(catalogue, db)
        context = LessonContext(lessons)
        return DraftingService(
            catalogue=types,
            drafts=SqlAlchemyDrafts(db),
            lessons=lessons,
            planning=LessonPlanning(db),
            content=content,
            as_content=ContentDestination(content, plugin_tool_additions(context, call)),
            saved_by=lambda ref, tool: ToolDestination(call, ref, tool),
            scripted_check=plugin_tool_check(types, context, call),
            drawings=TexDrawings(),
            learners=LessonLearners(db, learner_packs),
        )

    return over
