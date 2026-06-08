"""Batched prefetch + in-memory assembly for ``ExperimentViewBuilder.list_experiment_views``.

The dashboard's list-experiments endpoint used to call ``build_experiment_view``
once per experiment, which fanned out to ``ExperimentContextApplicationService.
get_experiment_context`` + ``_synced_executions`` + ``_selected_focal_learner_responses``
+ ``C4GovernanceApplicationService.c4_pack_approved`` — about 10 queries per
experiment. With 11 experiments in a workspace, that's ~110 round-trips.

This module collapses that into a constant number of queries by:

1. Computing the distinct sets of workspace_ids, plan_version_ids,
   class_ids, lesson_period_ids, student_ids, experiment_db_ids,
   execution_db_ids, condition-run artefact_ids needed across all
   experiments at once.
2. Issuing one batched ``IN(...)`` query per type via the new repository
   ``*_by_ids`` / ``*_per_*`` methods.
3. Stashing the results on ``ExperimentListPrefetch`` keyed by id.
4. Per-experiment view assembly becomes pure dict lookups — no I/O.

The single-experiment ``build_experiment_view`` path is unchanged; this
module owns the LIST path's batched alternative. The two paths share the
``_assemble_experiment_response`` + ``_readiness_response`` pure helpers
on ``ExperimentViewBuilder``.

Query count per ``list_experiment_views`` call:

- 1: ``list_experiments`` (existing, filter-driven)
- 1: ``evaluation_modes_for_experiments``
- 1: ``list_workspaces_by_ids``
- 1: ``list_plan_version_plans_by_ids``
- 1: ``list_lesson_periods_by_ids`` (when any lesson_period_ids exist)
- 1: ``count_learners_per_class``
- 1: ``count_diagnostics_per_class_plan``
- 1: ``latest_class_level_artefacts_per_plan_version(approved_only=False)``
- 1: ``latest_class_level_artefacts_per_plan_version(approved_only=True)``
- 1: ``list_executions_for_experiments``
- 1: ``list_condition_runs_for_executions`` (for the C4-approval check)
- 1: ``list_artefacts_by_ids`` (for the C4-approval check)
- 1: ``list_all_learners_for_classes`` (selected focal learners)
- 1: ``latest_diagnostic_per_student`` per plan_version_id with focal learners
  (bounded by distinct plan_version_ids with focal learners — typically O(1))

Total: 13 + O(distinct plan_versions with focals). Constant in N experiments.
"""

from __future__ import annotations

import uuid
from collections.abc import Sequence
from dataclasses import dataclass, field
from typing import TYPE_CHECKING

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application.experiment_context_service import (
    ExperimentContext,
    ExperimentFocalLearnerCandidate,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.domain import Hypothesis
from app.domains.experiments.domain.types import ConditionCode

if TYPE_CHECKING:
    from app.domains.artefacts.core.infrastructure.models import Artefact
    from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
        LessonPlan,
        PlanVersion,
    )
    from app.domains.assessments.models import ExitTicketSubmission
    from app.domains.experiments.infrastructure.models import (
        Experiment,
        ExperimentConditionRun,
        ExperimentExecution,
    )
    from app.domains.learners.models import LearnerProfile
    from app.domains.teaching.models import LessonPeriod, TeacherWorkspace


@dataclass
class ExperimentListPrefetch:
    """Every per-experiment lookup ``list_experiment_views`` needs, pre-fetched.

    Built by ``prefetch_for_list``; consumed by the
    ``..._from_prefetch`` helpers below. All keys are ids; the helpers do
    pure dict lookups with no further I/O.
    """

    workspaces_by_id: dict[uuid.UUID, TeacherWorkspace]
    plan_version_plans_by_id: dict[str, tuple[PlanVersion, LessonPlan]]
    lesson_periods_by_id: dict[uuid.UUID, LessonPeriod]
    learner_count_by_class: dict[uuid.UUID, int]
    diagnostic_count_by_class_plan: dict[tuple[uuid.UUID, str], int]
    latest_artefact_by_plan_version: dict[str, Artefact]
    latest_approved_artefact_by_plan_version: dict[str, Artefact]
    executions_by_experiment: dict[uuid.UUID, list[ExperimentExecution]] = field(
        default_factory=dict
    )
    condition_runs_by_execution: dict[uuid.UUID, list[ExperimentConditionRun]] = field(
        default_factory=dict
    )
    # Keyed by condition-run business id (the run's current pack), resolved via
    # the back-pointer — used by the C4-approval check below.
    artefacts_by_condition_run: dict[str, Artefact] = field(default_factory=dict)
    learners_by_class: dict[uuid.UUID, list[LearnerProfile]] = field(default_factory=dict)
    diagnostic_by_student_plan: dict[tuple[str, str], ExitTicketSubmission] = field(
        default_factory=dict
    )


async def _prefetch_focal_learner_state(
    *,
    repository: ExperimentRepositoryPort,
    db: AsyncSession,
    experiments: Sequence[Experiment],
    workspaces_by_id: dict[uuid.UUID, TeacherWorkspace],
) -> tuple[
    dict[uuid.UUID, list[LearnerProfile]],
    dict[tuple[str, str], ExitTicketSubmission],
]:
    """Roster + latest-diagnostic lookups for the focal-learner-selected experiments.

    Bounded by distinct (class, plan_version) pairs that actually have
    focal selections — typically a small subset of ``experiments``, so
    this stays effectively constant in N for the common dashboard view.
    """
    focal_class_ids: set[uuid.UUID] = set()
    plan_to_focal_student_ids: dict[str, set[str]] = {}
    for experiment in experiments:
        if not experiment.focal_learner_ids or experiment.plan_version_id is None:
            continue
        workspace = workspaces_by_id.get(experiment.teacher_workspace_id)
        if workspace is None or workspace.term_class_subject is None:
            continue
        focal_class_ids.add(workspace.term_class_subject.class_id)
        plan_to_focal_student_ids.setdefault(experiment.plan_version_id, set()).update(
            experiment.focal_learner_ids
        )
    learners_by_class: dict[uuid.UUID, list[LearnerProfile]] = {}
    for class_id in focal_class_ids:
        learners_by_class[class_id] = list(
            await repository.list_all_learners_for_class(db, class_id=class_id)
        )
    diagnostic_by_student_plan: dict[tuple[str, str], ExitTicketSubmission] = {}
    for plan_version_id, student_ids in plan_to_focal_student_ids.items():
        per_plan = await repository.latest_diagnostic_per_student(
            db, student_ids=list(student_ids), plan_version_id=plan_version_id
        )
        for student_id, diagnostic in per_plan.items():
            diagnostic_by_student_plan[(student_id, plan_version_id)] = diagnostic
    return learners_by_class, diagnostic_by_student_plan


async def prefetch_for_list(
    *,
    repository: ExperimentRepositoryPort,
    db: AsyncSession,
    experiments: Sequence[Experiment],
) -> ExperimentListPrefetch:
    """Issue every batched lookup ``list_experiment_views`` needs once.

    See module docstring for the per-query inventory. Order of calls is
    chosen so each layer can derive ids for the next (executions before
    condition runs before artefacts).
    """
    workspace_ids = {experiment.teacher_workspace_id for experiment in experiments}
    # Experiments awaiting their plan have no plan_version_id — exclude them from
    # every plan-keyed batch lookup (they contribute no plan/diagnostic/artefact).
    plan_version_ids = {
        experiment.plan_version_id
        for experiment in experiments
        if experiment.plan_version_id is not None
    }

    workspaces = await repository.list_workspaces_by_ids(db, list(workspace_ids))
    workspaces_by_id = {workspace.id: workspace for workspace in workspaces}

    plan_version_plans = await repository.list_plan_version_plans_by_ids(db, list(plan_version_ids))
    plan_version_plans_by_id = {pv.version_id: (pv, lp) for pv, lp in plan_version_plans}

    lesson_period_ids = {
        lp.lesson_period_id for pv, lp in plan_version_plans if lp.lesson_period_id is not None
    }
    # Include the lesson_period of experiments still awaiting their plan, so the
    # list view can still name the lesson before any plan exists.
    lesson_period_ids.update(
        experiment.lesson_period_id
        for experiment in experiments
        if experiment.lesson_period_id is not None
    )
    lesson_periods = await repository.list_lesson_periods_by_ids(db, list(lesson_period_ids))
    lesson_periods_by_id = {lp.id: lp for lp in lesson_periods}

    class_ids: set[uuid.UUID] = set()
    class_plan_pairs: set[tuple[uuid.UUID, str]] = set()
    for experiment in experiments:
        workspace = workspaces_by_id.get(experiment.teacher_workspace_id)
        if workspace is None or workspace.term_class_subject is None:
            continue
        class_id = workspace.term_class_subject.class_id
        class_ids.add(class_id)
        if experiment.plan_version_id is not None:
            class_plan_pairs.add((class_id, experiment.plan_version_id))

    learner_count_by_class = await repository.count_learners_per_class(
        db, class_ids=list(class_ids)
    )
    diagnostic_count_by_class_plan = await repository.count_diagnostics_per_class_plan(
        db, pairs=list(class_plan_pairs)
    )

    latest_artefact_by_plan_version = (
        await repository.latest_class_level_artefacts_per_plan_version(
            db, plan_version_ids=list(plan_version_ids), approved_only=False
        )
    )
    latest_approved_artefact_by_plan_version = (
        await repository.latest_class_level_artefacts_per_plan_version(
            db, plan_version_ids=list(plan_version_ids), approved_only=True
        )
    )

    executions = await repository.list_executions_for_experiments(
        db, experiment_db_ids=[experiment.id for experiment in experiments]
    )
    executions_by_experiment: dict[uuid.UUID, list[ExperimentExecution]] = {}
    for execution in executions:
        executions_by_experiment.setdefault(execution.experiment_db_id, []).append(execution)

    condition_runs = await repository.list_condition_runs_for_executions(
        db, execution_db_ids=[execution.id for execution in executions]
    )
    condition_runs_by_execution: dict[uuid.UUID, list[ExperimentConditionRun]] = {}
    for run in condition_runs:
        condition_runs_by_execution.setdefault(run.execution_db_id, []).append(run)

    # The C4-approval check needs each C4 run's current pack, resolved via the
    # back-pointer (artefacts.experiment_condition_run_id), keyed by run id.
    c4_run_ids = [
        run.experiment_condition_run_id
        for run in condition_runs
        if run.condition_code == ConditionCode.C4.value
    ]
    artefacts_by_condition_run = await repository.current_artefacts_by_condition_run(
        db, c4_run_ids
    )

    learners_by_class, diagnostic_by_student_plan = await _prefetch_focal_learner_state(
        repository=repository,
        db=db,
        experiments=experiments,
        workspaces_by_id=workspaces_by_id,
    )

    return ExperimentListPrefetch(
        workspaces_by_id=workspaces_by_id,
        plan_version_plans_by_id=plan_version_plans_by_id,
        lesson_periods_by_id=lesson_periods_by_id,
        learner_count_by_class=learner_count_by_class,
        diagnostic_count_by_class_plan=diagnostic_count_by_class_plan,
        latest_artefact_by_plan_version=latest_artefact_by_plan_version,
        latest_approved_artefact_by_plan_version=latest_approved_artefact_by_plan_version,
        executions_by_experiment=executions_by_experiment,
        condition_runs_by_execution=condition_runs_by_execution,
        artefacts_by_condition_run=artefacts_by_condition_run,
        learners_by_class=learners_by_class,
        diagnostic_by_student_plan=diagnostic_by_student_plan,
    )


def build_experiment_context_from_prefetch(
    experiment: Experiment, prefetch: ExperimentListPrefetch
) -> ExperimentContext | None:
    """Assemble ``ExperimentContext`` for one experiment from pre-fetched data.

    Returns ``None`` if either the workspace or the plan-version is
    missing from the prefetch — those are the same conditions the
    single-experiment path raises ``ExperimentApplicationError`` for, but
    in the LIST view we drop the experiment from the result rather than
    failing the whole call.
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

    base_pack_ready = prefetch.latest_artefact_by_plan_version.get(plan_version_id) is not None
    base_pack_approved = (
        prefetch.latest_approved_artefact_by_plan_version.get(plan_version_id) is not None
    )

    return ExperimentContext.from_loaded(
        workspace=workspace,
        plan_version=plan_version,
        lesson_plan=lesson_plan,
        lesson_period=lesson_period,
        learner_count=learner_count,
        diagnostic_count=diagnostic_count,
        base_pack_ready=base_pack_ready,
        base_pack_approved=base_pack_approved,
    )


def executions_for_experiment_from_prefetch(
    experiment: Experiment, prefetch: ExperimentListPrefetch
) -> list[ExperimentExecution]:
    """Pure lookup — executions for one experiment in created_at desc order.

    Matches the single-experiment ``_synced_executions`` shape; the
    ``sync_execution_progress`` step is currently a no-op so we don't need
    to call it here.
    """
    return list(prefetch.executions_by_experiment.get(experiment.id, []))


def c4_pack_approved_from_prefetch(
    experiment: Experiment, prefetch: ExperimentListPrefetch
) -> bool:
    """Pure lookup: is there an APPROVED C4 artefact across this experiment's H1 executions?"""
    from app.domains.artefacts.core.domain.types import ArtefactReviewStatus

    executions = prefetch.executions_by_experiment.get(experiment.id, [])
    for execution in executions:
        if execution.hypothesis != Hypothesis.H1.value:
            continue
        for run in prefetch.condition_runs_by_execution.get(execution.id, []):
            if run.condition_code != ConditionCode.C4.value:
                continue
            artefact = prefetch.artefacts_by_condition_run.get(run.experiment_condition_run_id)
            if artefact is not None and artefact.review_status == ArtefactReviewStatus.APPROVED:
                return True
    return False


def selected_focal_learner_candidates_from_prefetch(
    experiment: Experiment, prefetch: ExperimentListPrefetch
) -> list[ExperimentFocalLearnerCandidate]:
    """Pure lookup: selected focal learners + their latest diagnostics.

    Mirrors ``ExperimentContextApplicationService.list_selected_focal_learner_candidates``
    but consumes pre-fetched maps. Returns an empty list when the
    experiment has no selected focals or its class roster wasn't fetched.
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
