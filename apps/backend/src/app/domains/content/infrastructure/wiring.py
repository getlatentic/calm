"""Composition root for content, and for the content engine's MCP server that serves it."""

from __future__ import annotations

from mcp.server import MCPServer

from app.db.session import AsyncSessionLocal
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.content.application.kinds import (
    ArtefactContent,
    ClassTestContent,
    ContentKind,
    LessonPlanContent,
)
from app.domains.content.application.records import ContentRecords
from app.domains.content.application.service import ContentService
from app.domains.content.domain.types import BuiltIn
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.generators import (
    ClassTestGenerator,
    LessonNoteGenerator,
    RevisionPackGenerator,
)
from app.domains.content.infrastructure.lesson_plans import PlanVersionFreezer
from app.domains.content.infrastructure.records import ClassTestItems, SqlAlchemyContentRecords
from app.domains.content.infrastructure.review import (
    AssessmentRelease,
    LifecycleApprover,
    RevisionConversation,
)
from app.domains.content_engine.infrastructure.engine import Engine
from app.domains.content_engine.infrastructure.generator import EngineGenerator
from app.domains.content_engine.infrastructure.plan_engine import PlanImportEngine
from app.domains.content_engine.infrastructure.plan_writer import PlanWriter
from app.domains.content_engine.infrastructure.wiring import (
    build_drafting_service,
    build_plan_import_service,
)
from app.domains.content_engine.infrastructure.writer import EngineWriter
from app.domains.content_engine.mcp.server import build_content_mcp
from app.infra.dspy_lm import build_dspy_lm


def content_kinds(records: ContentRecords) -> dict[str, ContentKind]:
    """Each built-in type's handler, over the stores and gates it is decided through."""
    approver, approvals = LifecycleApprover(), ArtefactRepository()
    return {
        BuiltIn.REVISION_NOTE.value: ArtefactContent(approver, approvals),
        BuiltIn.LESSON_NOTE.value: ArtefactContent(approver, approvals),
        BuiltIn.CLASS_TEST.value: ClassTestContent(
            approver,
            approvals,
            questions=ClassTestItems(),
            release=AssessmentRelease(),
            records=records,
        ),
        BuiltIn.LESSON_PLAN.value: LessonPlanContent(PlanVersionFreezer()),
    }


def build_content_mcp_server() -> MCPServer:
    return build_content_mcp(
        drafting=build_drafting_service,
        content=build_content_service,
        catalogue=build_content_catalogue,
        importing=build_plan_import_service,
        sessions=AsyncSessionLocal,
    )


def build_content_engine() -> Engine:
    """The engine over the MCP server in memory. The writer's model opens only when it writes."""
    return Engine(build_content_mcp_server, lambda: EngineWriter(build_dspy_lm()))


def build_plan_import_engine() -> PlanImportEngine:
    """Plan imports over the MCP server in memory. The model opens only when it writes."""
    return PlanImportEngine(build_content_mcp_server, lambda: PlanWriter(build_dspy_lm()))


def build_content_service() -> ContentService:
    """Generators open a model only when they generate, so building this opens none."""
    records = SqlAlchemyContentRecords()
    return ContentService(
        catalogue=build_content_catalogue(),
        records=records,
        kinds=content_kinds(records),
        generators={
            BuiltIn.REVISION_NOTE.value: RevisionPackGenerator(),
            BuiltIn.CLASS_TEST.value: ClassTestGenerator(),
            BuiltIn.LESSON_NOTE.value: LessonNoteGenerator(),
        },
        engine_kind=ArtefactContent(LifecycleApprover(), ArtefactRepository()),
        engine_generator=EngineGenerator(build_content_engine()),
        revisions=RevisionConversation(),
    )
