"""Composition root for content."""

from __future__ import annotations

from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.artefacts.core.infrastructure.specifications import (
    SqlAlchemyContentSpecifications,
)
from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.application.kinds import (
    ArtefactContent,
    ClassTestContent,
    ContentKind,
    LessonPlanContent,
)
from app.domains.content.application.records import ContentRecords
from app.domains.content.application.service import ContentService
from app.domains.content.domain.types import ContentType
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


def build_content_catalogue() -> ContentCatalogue:
    return ContentCatalogue(SqlAlchemyContentSpecifications())


def content_kinds(records: ContentRecords) -> dict[ContentType, ContentKind]:
    """Each content type's handler, over the stores and gates it is decided through."""
    approver, approvals = LifecycleApprover(), ArtefactRepository()
    return {
        ContentType.REVISION_PACK: ArtefactContent(approver, approvals),
        ContentType.LESSON_NOTE: ArtefactContent(approver, approvals),
        ContentType.CLASS_TEST: ClassTestContent(
            approver,
            approvals,
            questions=ClassTestItems(),
            release=AssessmentRelease(),
            records=records,
        ),
        ContentType.LESSON_PLAN: LessonPlanContent(PlanVersionFreezer()),
    }


def build_content_service() -> ContentService:
    """Generators open a model only when they generate, so building this opens none."""
    records = SqlAlchemyContentRecords()
    return ContentService(
        records=records,
        kinds=content_kinds(records),
        generators={
            ContentType.REVISION_PACK: RevisionPackGenerator(),
            ContentType.CLASS_TEST: ClassTestGenerator(),
            ContentType.LESSON_NOTE: LessonNoteGenerator(),
        },
        revisions=RevisionConversation(),
    )
