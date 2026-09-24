"""Composition root for content."""

from __future__ import annotations

from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.artefacts.core.infrastructure.specifications import (
    SqlAlchemyContentSpecifications,
)
from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.application.service import ContentService
from app.domains.content.domain.types import ContentType
from app.domains.content.infrastructure.generators import (
    ClassTestGenerator,
    LessonNoteDraftGenerator,
    RevisionPackGenerator,
)
from app.domains.content.infrastructure.records import ClassTestItems, SqlAlchemyContentRecords
from app.domains.content.infrastructure.review import (
    AssessmentRelease,
    LifecycleApprover,
    RevisionConversation,
)


def build_content_catalogue() -> ContentCatalogue:
    return ContentCatalogue(SqlAlchemyContentSpecifications())


def build_content_service() -> ContentService:
    """Generators open a model only when they generate, so building this opens none."""
    return ContentService(
        records=SqlAlchemyContentRecords(),
        questions=ClassTestItems(),
        generators={
            ContentType.REVISION_PACK: RevisionPackGenerator(),
            ContentType.CLASS_TEST: ClassTestGenerator(),
            ContentType.LESSON_NOTE_DRAFT: LessonNoteDraftGenerator(),
        },
        approver=LifecycleApprover(),
        release=AssessmentRelease(),
        approvals=ArtefactRepository(),
        revisions=RevisionConversation(),
    )
