"""Composition root for artefact revision.

Each executor owns a language model, so building the service builds three. That
cost is why the executors are passed in rather than defaulted: a caller that
only reads a thread never comes through here.
"""

from __future__ import annotations

from app.domains.artefact_revision.application.diagnostic_executor import (
    DiagnosticRevisionExecutor,
)
from app.domains.artefact_revision.application.review_pack_executor import (
    ReviewPackRevisionExecutor,
)
from app.domains.artefact_revision.application.service import ArtefactRevisionService
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository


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
        )
    )
