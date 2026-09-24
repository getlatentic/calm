"""Composition root for the artefacts cluster.

The use cases below take their collaborators; this is the one module that knows
which adapter satisfies each. HTTP routes, Celery tasks and the synthetic
teacher all build through here, so none of them constructs a repository itself
and none of them decides differently from the others.
"""

from __future__ import annotations

from app.domains.artefacts.core.application.build_jobs import ArtefactLifecycleManager
from app.domains.artefacts.core.application.service import ArtefactApplicationService
from app.domains.artefacts.core.infrastructure.artefact_store import ArtefactStore
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository


def build_artefact_service() -> ArtefactApplicationService:
    """Read/approve/export over persisted artefacts."""
    repository = ArtefactRepository()
    return ArtefactApplicationService(repository, ArtefactStore(), approvals=repository)


def build_lifecycle_manager() -> ArtefactLifecycleManager:
    """The artefact lifecycle the review-pack routes drive."""
    return ArtefactLifecycleManager(build_artefact_service())
