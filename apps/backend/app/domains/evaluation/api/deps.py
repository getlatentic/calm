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
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.evaluation.application.audit_service import AuditApplicationService
from app.domains.evaluation.application.blinding_key_service import BlindingKeyService
from app.domains.evaluation.application.export_service import ExportApplicationService
from app.domains.evaluation.application.peer_ports import LearnerNamesPort, PackArtefactsPort
from app.domains.evaluation.application.ports import EvaluationRepositoryPort
from app.domains.evaluation.application.rater_assignment_service import (
    RaterAssignmentService,
)
from app.domains.evaluation.application.rating_import_service import (
    RatingImportApplicationService,
)
from app.domains.evaluation.application.service import EvaluationApplicationService
from app.domains.evaluation.application.statistics_service import (
    StatisticsApplicationService,
)
from app.domains.evaluation.infrastructure.repository import EvaluationRepository
from app.domains.experiments.application.experiment_context_service import (
    ExperimentContextApplicationService,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.learners.infrastructure.repository import LearnerRepository


def experiment_repository(db: AsyncSession = Depends(get_db)) -> ExperimentRepositoryPort:
    """The experiment repository every evaluation service reads through."""
    return ExperimentRepository(db)


def evaluation_repository() -> EvaluationRepositoryPort:
    """Evaluation's own persistence. Still session-per-call, so it takes no session."""
    return EvaluationRepository()


def pack_artefacts() -> PackArtefactsPort:
    """The generated packs a rater packet points at."""
    return ArtefactRepository()


def learner_names() -> LearnerNamesPort:
    """The learner names an assignment lane displays."""
    return LearnerRepository()


def experiment_context(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
) -> ExperimentContextApplicationService:
    """The lesson/workspace context a packet is presented against."""
    return ExperimentContextApplicationService(experiments)


def evaluation_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
    repository: EvaluationRepositoryPort = Depends(evaluation_repository),
    context: ExperimentContextApplicationService = Depends(experiment_context),
    artefacts: PackArtefactsPort = Depends(pack_artefacts),
) -> EvaluationApplicationService:
    """The interactive rater workflow: queues, packet detail, saved ratings."""
    return EvaluationApplicationService(
        repository,
        experiment_repository=experiments,
        experiment_context_service=context,
        artefact_repository=artefacts,
    )


def audit_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
    repository: EvaluationRepositoryPort = Depends(evaluation_repository),
    context: ExperimentContextApplicationService = Depends(experiment_context),
    artefacts: PackArtefactsPort = Depends(pack_artefacts),
) -> AuditApplicationService:
    """The source-grounding audit lane."""
    return AuditApplicationService(
        repository,
        experiment_repository=experiments,
        experiment_context_service=context,
        artefact_repository=artefacts,
    )


def statistics_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
    repository: EvaluationRepositoryPort = Depends(evaluation_repository),
) -> StatisticsApplicationService:
    """Hypothesis tests and inter-rater reliability over an experiment's ratings."""
    return StatisticsApplicationService(repository, experiment_repository=experiments)


def export_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
    repository: EvaluationRepositoryPort = Depends(evaluation_repository),
) -> ExportApplicationService:
    """The analysis-dataset export."""
    return ExportApplicationService(repository, experiment_repository=experiments)


def rater_assignment_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
    repository: EvaluationRepositoryPort = Depends(evaluation_repository),
    learners: LearnerNamesPort = Depends(learner_names),
) -> RaterAssignmentService:
    """Who rates what: the assignment lanes and each rater's own queue."""
    return RaterAssignmentService(
        repository, experiment_repository=experiments, learner_repository=learners
    )


def rating_import_service(
    repository: EvaluationRepositoryPort = Depends(evaluation_repository),
) -> RatingImportApplicationService:
    """Offline rating sheets, replayed into the store."""
    return RatingImportApplicationService(repository)


def blinding_key_service(
    experiments: ExperimentRepositoryPort = Depends(experiment_repository),
    repository: EvaluationRepositoryPort = Depends(evaluation_repository),
) -> BlindingKeyService:
    """Server-side de-anonymisation of the blinded candidate order."""
    return BlindingKeyService(repository, experiment_repository=experiments)
