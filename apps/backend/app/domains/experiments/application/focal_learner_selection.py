"""Decide which learners an experiment may study."""

from __future__ import annotations

from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.infrastructure.models import Experiment
from app.domains.learners.models import LearnerProfile


async def select_focal_learners(
    *,
    db: AsyncSession,
    repository: ExperimentRepositoryPort,
    experiment: Experiment,
) -> list[LearnerProfile]:
    """Resolve the experiment's selected focal-learner IDs to LearnerProfile rows.

    Every selected learner must be in the workspace's class AND hold a diagnostic
    submission for the plan version; each way of failing that raises its own 409.
    """
    if experiment.plan_version_id is None:
        raise ExperimentApplicationError(409, "experiment_plan_not_authored")
    selected_ids = list(experiment.focal_learner_ids or [])
    if not selected_ids:
        raise ExperimentApplicationError(409, "focal_learners_not_selected")

    class_id = await _workspace_class_id(db=db, repository=repository, experiment=experiment)
    in_class = {
        learner.student_id: learner
        for learner in await repository.list_all_learners_for_class(db, class_id=class_id)
    }
    learners: list[LearnerProfile] = []
    for learner_id in selected_ids:
        learner = in_class.get(learner_id)
        if learner is None:
            raise ExperimentApplicationError(409, "focal_learner_not_in_workspace_class")
        diagnostic = await repository.latest_diagnostic_for_learner(
            db,
            student_id=learner.student_id,
            plan_version_id=experiment.plan_version_id,
        )
        if diagnostic is None:
            raise ExperimentApplicationError(409, "focal_learner_evidence_missing")
        learners.append(learner)
    return learners


async def _workspace_class_id(
    *,
    db: AsyncSession,
    repository: ExperimentRepositoryPort,
    experiment: Experiment,
) -> UUID:
    """The class taught in this experiment's workspace — the only one it may select from."""
    workspace = await repository.get_workspace(db, experiment.teacher_workspace_id)
    if workspace is None or workspace.term_class_subject is None:
        raise ExperimentApplicationError(409, "workspace_class_not_found")
    return workspace.term_class_subject.class_id
