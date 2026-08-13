"""Composition root for the experiments HTTP surface.

One repository per request, bound to the session FastAPI already opened. Routes
inject it rather than constructing one, so nothing below the route decides for
itself which session it runs in.
"""

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.evaluation.api.deps import statistics_service
from app.domains.evaluation.application.statistics_service import StatisticsApplicationService
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.application.workflow_service import WorkflowApplicationService
from app.domains.experiments.infrastructure.repository import ExperimentRepository


def experiment_repository(db: AsyncSession = Depends(get_db)) -> ExperimentRepositoryPort:
    """The repository every experiments route reads and writes through."""
    return ExperimentRepository(db)


def workflow_service(
    repository: ExperimentRepositoryPort = Depends(experiment_repository),
    statistics: StatisticsApplicationService = Depends(statistics_service),
) -> WorkflowApplicationService:
    """The workflow snapshot, which reads an experiment's detail and its ratings.

    The one place the experiments surface names evaluation: the snapshot spans
    both, so the composition happens here rather than inside the use case.
    """
    return WorkflowApplicationService(repository, statistics)
