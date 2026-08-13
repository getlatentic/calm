"""Composition root for the evaluation HTTP surface.

Evaluation reads the experiments it evaluates, so this module — and only this
module — names both domains: it builds each application service over the same
per-request, session-bound experiment repository. Routes ask for a finished
service, so the transport layer never reaches into the experiments domain
itself (``lint-imports``: "evaluation transport+persistence do not
DIRECTLY import experiments").
"""

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.evaluation.application.audit_service import AuditApplicationService
from app.domains.evaluation.application.blinding_key_service import BlindingKeyService
from app.domains.evaluation.application.export_service import ExportApplicationService
from app.domains.evaluation.application.rater_assignment_service import (
    RaterAssignmentService,
)
from app.domains.evaluation.application.service import EvaluationApplicationService
from app.domains.evaluation.application.statistics_service import (
    StatisticsApplicationService,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.infrastructure.repository import ExperimentRepository


def experiment_repository(db: AsyncSession = Depends(get_db)) -> ExperimentRepositoryPort:
    """The experiment repository every evaluation service reads through."""
    return ExperimentRepository(db)


def evaluation_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
) -> EvaluationApplicationService:
    """The interactive rater workflow: queues, packet detail, saved ratings."""
    return EvaluationApplicationService(experiment_repository=experiments)


def audit_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
) -> AuditApplicationService:
    """The source-grounding audit lane."""
    return AuditApplicationService(experiment_repository=experiments)


def statistics_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
) -> StatisticsApplicationService:
    """Hypothesis tests and inter-rater reliability over an experiment's ratings."""
    return StatisticsApplicationService(experiment_repository=experiments)


def export_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
) -> ExportApplicationService:
    """The analysis-dataset export."""
    return ExportApplicationService(experiment_repository=experiments)


def rater_assignment_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
) -> RaterAssignmentService:
    """Who rates what: the assignment lanes and each rater's own queue."""
    return RaterAssignmentService(experiment_repository=experiments)


def blinding_key_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
) -> BlindingKeyService:
    """Server-side de-anonymisation of the blinded candidate order."""
    return BlindingKeyService(experiment_repository=experiments)
