"""Composition root for materials."""

from __future__ import annotations

from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.artefacts.core.infrastructure.specifications import (
    SqlAlchemyMaterialSpecifications,
)
from app.domains.materials.application.catalogue import MaterialCatalogue
from app.domains.materials.application.materials import MaterialService
from app.domains.materials.domain.types import MaterialType
from app.domains.materials.infrastructure.generators import (
    ClassTestGenerator,
    LessonNoteDraftGenerator,
    RevisionPackGenerator,
)
from app.domains.materials.infrastructure.records import ClassTestItems, SqlAlchemyMaterialRecords
from app.domains.materials.infrastructure.review import (
    AssessmentRelease,
    LifecycleApprover,
    RevisionConversation,
)


def build_material_catalogue() -> MaterialCatalogue:
    return MaterialCatalogue(SqlAlchemyMaterialSpecifications())


def build_material_service() -> MaterialService:
    """Generators open a model only when they generate, so building this opens none."""
    return MaterialService(
        records=SqlAlchemyMaterialRecords(),
        questions=ClassTestItems(),
        generators={
            MaterialType.REVISION_PACK: RevisionPackGenerator(),
            MaterialType.CLASS_TEST: ClassTestGenerator(),
            MaterialType.LESSON_NOTE_DRAFT: LessonNoteDraftGenerator(),
        },
        approver=LifecycleApprover(),
        release=AssessmentRelease(),
        approvals=ArtefactRepository(),
        revisions=RevisionConversation(),
    )
