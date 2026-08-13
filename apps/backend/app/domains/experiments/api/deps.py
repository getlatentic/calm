"""Composition root for the experiments HTTP surface.

One repository per request, bound to the session FastAPI already opened. Routes
inject it rather than constructing one, so nothing below the route decides for
itself which session it runs in.
"""

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.infrastructure.repository import ExperimentRepository


def experiment_repository(db: AsyncSession = Depends(get_db)) -> ExperimentRepositoryPort:
    """The repository every experiments route reads and writes through."""
    return ExperimentRepository(db)
