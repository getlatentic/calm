"""The precondition a synthetic-student run has to clear before it starts.

Not a view — it reads the same experiment context the dashboard does, which is
why it sits here, but its job is to refuse a run rather than to render one.
"""

from __future__ import annotations

from app.domains.experiments.application.c4_governance_service import c4_pack_approved
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.experiment_context_service import (
    ExperimentContextApplicationService,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.infrastructure.models import Experiment


async def resolve_synthetic_students_context(
    experiments: ExperimentRepositoryPort,
    *,
    experiment: Experiment,
) -> tuple[str, str | None]:
    """Verify the synthetic-students precondition and return ``(plan_version_id, class_id)``.

    Raises ``ExperimentApplicationError(409)`` if the class-level base pack is not
    approved yet (synthetic students must answer a teacher-approved diagnostic).
    """
    context = await ExperimentContextApplicationService(experiments).get_experiment_context(
        experiment=experiment
    )
    if experiment.plan_version_id is None:
        raise ExperimentApplicationError(409, "experiment_plan_not_authored")
    # The base pack is the teacher-validated C4 condition-run artefact — gate on
    # its approval, not the auto-approved C3 (which would let students answer an
    # unvalidated diagnostic).
    if not await c4_pack_approved(experiments=experiments, experiment=experiment):
        raise ExperimentApplicationError(
            409, "Approve the class-level base pack before running synthetic students."
        )
    tcs = context.workspace.term_class_subject
    class_id = str(tcs.class_id) if tcs is not None and tcs.class_id is not None else None
    return experiment.plan_version_id, class_id
