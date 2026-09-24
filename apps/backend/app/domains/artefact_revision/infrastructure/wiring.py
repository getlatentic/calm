"""Composition root for artefact revision.

Each executor owns a language model, so building the service builds four. That
cost is why the executors are passed in rather than defaulted: a caller that
only reads a thread never comes through here.
"""

from __future__ import annotations

from app.domains.artefact_revision.application.diagnostic_executor import (
    DiagnosticRevisionExecutor,
)
from app.domains.artefact_revision.application.lesson_note_draft_executor import (
    LessonNoteDraftRevisionExecutor,
)
from app.domains.artefact_revision.application.review_pack_executor import (
    ReviewPackRevisionExecutor,
)
from app.domains.artefact_revision.application.service import ArtefactRevisionService
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.artefacts.core.infrastructure.specifications import (
    SqlAlchemyMaterialSpecifications,
)
from app.domains.artefacts.lesson_note_draft.infrastructure.dspy.write_note_step import (
    DSPyLessonNoteReviser,
)
from app.domains.artefacts.lesson_note_draft.infrastructure.repository import (
    SqlAlchemyLessonNoteDrafts,
)
from app.infra.dspy_lm import build_dspy_lm


def build_artefact_revision_service() -> ArtefactRevisionService:
    """The revision conversation, with one executor per artefact type."""
    from app.domains.artefact_revision.application.lesson_plan_executor import (
        LessonPlanRevisionExecutor,
    )

    return ArtefactRevisionService(
        (
            LessonPlanRevisionExecutor(),
            ReviewPackRevisionExecutor(ArtefactRepository()),
            DiagnosticRevisionExecutor(),
            LessonNoteDraftRevisionExecutor(
                SqlAlchemyLessonNoteDrafts(),
                DSPyLessonNoteReviser(lm=build_dspy_lm()),
                SqlAlchemyMaterialSpecifications(),
            ),
        )
    )
