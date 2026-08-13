"""Build evaluation services in tests without repeating their collaborator list.

The services take every collaborator as a required argument, so a test that
exercises one lane still has to name the others. These builders supply inert
stand-ins for the lanes under test, and the real thing where behaviour depends
on it.
"""

from __future__ import annotations

from typing import Any, cast

from app.domains.evaluation.application.audit_service import AuditApplicationService
from app.domains.evaluation.application.peer_ports import LearnerNamesPort, PackArtefactsPort
from app.domains.evaluation.application.ports import EvaluationRepositoryPort
from app.domains.evaluation.application.rater_assignment_service import RaterAssignmentService
from app.domains.evaluation.application.service import EvaluationApplicationService
from app.domains.experiments.application.experiment_context_service import (
    ExperimentContextApplicationService,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort


class NoPackArtefacts:
    """A packs port that finds nothing — for lanes that never resolve a pack."""

    async def get_plan(self, db: Any, artefact_plan_id: str) -> None:
        return None

    async def current_artefact_for_condition_run(self, db: Any, run_id: str) -> None:
        return None


class NoLearnerNames:
    """A learner-names port that knows nobody."""

    async def list_names_by_student_ids(
        self, db: Any, student_ids: set[str]
    ) -> dict[str, str | None]:
        return {}


def audit_service(
    *,
    repository: EvaluationRepositoryPort,
    experiments: ExperimentRepositoryPort,
    artefacts: PackArtefactsPort | None = None,
) -> AuditApplicationService:
    """The source-grounding audit lane."""
    return AuditApplicationService(
        repository,
        experiment_repository=experiments,
        experiment_context_service=ExperimentContextApplicationService(experiments),
        artefact_repository=artefacts or cast(PackArtefactsPort, NoPackArtefacts()),
    )


def evaluation_service(
    *,
    repository: EvaluationRepositoryPort,
    experiments: ExperimentRepositoryPort,
    artefacts: PackArtefactsPort | None = None,
) -> EvaluationApplicationService:
    """The interactive rater workflow."""
    return EvaluationApplicationService(
        repository,
        experiment_repository=experiments,
        experiment_context_service=ExperimentContextApplicationService(experiments),
        artefact_repository=artefacts or cast(PackArtefactsPort, NoPackArtefacts()),
    )


def rater_assignment_service(
    *,
    repository: EvaluationRepositoryPort,
    experiments: ExperimentRepositoryPort,
    learners: LearnerNamesPort | None = None,
) -> RaterAssignmentService:
    """Who rates what."""
    return RaterAssignmentService(
        repository,
        experiment_repository=experiments,
        learner_repository=learners or cast(LearnerNamesPort, NoLearnerNames()),
    )
