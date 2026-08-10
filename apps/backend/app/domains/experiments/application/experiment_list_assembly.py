"""Per-experiment view assembly from an ``ExperimentListPrefetch``.

The other half of the list path: ``experiment_list_prefetch`` does the I/O,
this module turns the resulting id-keyed maps into one experiment's view. Every
function here is a pure dict lookup — no session, no repository, no awaits — so
``list_experiment_views`` pays for its data once and then assembles N responses
in memory.

Import the module rather than the names (``from ... import
experiment_list_assembly as assemble``): read at the call site, ``assemble.
c4_artefact(experiment, prefetch)`` says what a bare ``c4_artefact`` cannot.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from app.domains.experiments.application.experiment_context_service import (
    ExperimentContext,
    ExperimentFocalLearnerCandidate,
)
from app.domains.experiments.application.experiment_list_prefetch import ExperimentListPrefetch
from app.domains.experiments.domain import Hypothesis
from app.domains.experiments.domain.types import ConditionCode

if TYPE_CHECKING:
    from app.domains.artefacts.core.infrastructure.models import Artefact
    from app.domains.experiments.infrastructure.models import Experiment, ExperimentExecution


def experiment_context(
    experiment: Experiment, prefetch: ExperimentListPrefetch
) -> ExperimentContext | None:
    """Assemble ``ExperimentContext`` for one experiment from pre-fetched data.

    Returns ``None`` if either the workspace or the plan-version is missing from
    the prefetch — the same conditions the single-experiment path raises
    ``ExperimentApplicationError`` for, but in the LIST view we drop the
    experiment from the result rather than failing the whole call.
    """
    workspace = prefetch.workspaces_by_id.get(experiment.teacher_workspace_id)
    if workspace is None:
        return None

    learner_count = (
        prefetch.learner_count_by_class.get(workspace.term_class_subject.class_id, 0)
        if workspace.term_class_subject is not None
        else 0
    )

    # Awaiting its plan — keep it in the list in the "no plan yet" shape.
    if experiment.plan_version_id is None:
        lesson_period = (
            prefetch.lesson_periods_by_id.get(experiment.lesson_period_id)
            if experiment.lesson_period_id is not None
            else None
        )
        return ExperimentContext.awaiting_plan(
            workspace=workspace, lesson_period=lesson_period, learner_count=learner_count
        )

    plan_version_id = experiment.plan_version_id
    plan_pair = prefetch.plan_version_plans_by_id.get(plan_version_id)
    if plan_pair is None:
        return None
    plan_version, lesson_plan = plan_pair
    lesson_period = prefetch.lesson_periods_by_id.get(lesson_plan.lesson_period_id)

    diagnostic_count = 0
    if workspace.term_class_subject is not None:
        class_id = workspace.term_class_subject.class_id
        diagnostic_count = prefetch.diagnostic_count_by_class_plan.get(
            (class_id, plan_version_id), 0
        )

    return ExperimentContext.from_loaded(
        workspace=workspace,
        plan_version=plan_version,
        lesson_plan=lesson_plan,
        lesson_period=lesson_period,
        learner_count=learner_count,
        diagnostic_count=diagnostic_count,
    )


def executions(
    experiment: Experiment, prefetch: ExperimentListPrefetch
) -> list[ExperimentExecution]:
    """This experiment's executions, in created_at desc order.

    Matches the single-experiment ``_synced_executions`` shape; the
    ``sync_execution_progress`` step is currently a no-op so we don't need to
    call it here.
    """
    return list(prefetch.executions_by_experiment.get(experiment.id, []))


def c4_artefact(experiment: Experiment, prefetch: ExperimentListPrefetch) -> Artefact | None:
    """The C4 base-pack artefact (any status) across this experiment's H1 runs.

    Mirrors ``C4GovernanceApplicationService.current_c4_artefact`` for the
    batched list path. The caller derives ``base_pack_ready`` (artefact present)
    and ``base_pack_approved`` (artefact review status) from it.
    """
    for execution in prefetch.executions_by_experiment.get(experiment.id, []):
        if execution.hypothesis != Hypothesis.H1.value:
            continue
        for run in prefetch.condition_runs_by_execution.get(execution.id, []):
            if run.condition_code != ConditionCode.C4.value:
                continue
            artefact = prefetch.artefacts_by_condition_run.get(run.experiment_condition_run_id)
            if artefact is not None:
                return artefact
    return None


def focal_learner_candidates(
    experiment: Experiment, prefetch: ExperimentListPrefetch
) -> list[ExperimentFocalLearnerCandidate]:
    """The selected focal learners plus their latest diagnostics.

    Mirrors ``ExperimentContextApplicationService.list_selected_focal_learner_candidates``
    but consumes pre-fetched maps. Returns an empty list when the experiment has
    no selected focals or its class roster wasn't fetched.
    """
    selected_ids = list(experiment.focal_learner_ids or [])
    if not selected_ids:
        return []
    workspace = prefetch.workspaces_by_id.get(experiment.teacher_workspace_id)
    if workspace is None or workspace.term_class_subject is None:
        return []
    learners = prefetch.learners_by_class.get(workspace.term_class_subject.class_id, [])
    learner_by_id = {learner.student_id: learner for learner in learners}
    candidates: list[ExperimentFocalLearnerCandidate] = []
    for student_id in selected_ids:
        learner = learner_by_id.get(student_id)
        if learner is None:
            continue
        diagnostic = (
            prefetch.diagnostic_by_student_plan.get((student_id, experiment.plan_version_id))
            if experiment.plan_version_id is not None
            else None
        )
        candidates.append(ExperimentFocalLearnerCandidate(learner=learner, diagnostic=diagnostic))
    return candidates
