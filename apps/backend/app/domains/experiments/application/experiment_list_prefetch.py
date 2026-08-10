"""Batched reads for ``ExperimentViewBuilder.list_experiment_views``.

The dashboard's list-experiments endpoint used to call ``build_experiment_view``
once per experiment, which fanned out to ``ExperimentContextApplicationService.
get_experiment_context`` + ``_synced_executions`` + ``_selected_focal_learner_responses``
+ ``C4GovernanceApplicationService.c4_pack_approved`` — about 10 queries per
experiment. With 11 experiments in a workspace, that's ~110 round-trips.

This module collapses that into a constant number of queries. It is built in
two halves:

* **Selection** — pure functions (``plan_version_ids``, ``lesson_period_ids``,
  ``class_ids``, ``class_plan_pairs``, ``focal_class_ids``,
  ``focal_students_by_plan``) that answer "which ids does this layer need?".
  They own every rule worth testing and touch no database, so
  ``tests/test_experiment_list_selection.py`` exercises them with plain objects.
* **Reading** — ``_BatchedReads``, one method per round-trip, each a thin
  ``IN(...)`` call built from a selection function.

``prefetch_for_list`` chains the two into an ``ExperimentListPrefetch``; the
per-experiment view assembly then does pure dict lookups with no further I/O
(see ``experiment_list_assembly``). The single-experiment
``build_experiment_view`` path is unchanged.

Query count per ``list_experiment_views`` call:

- 1: ``list_experiments`` (the caller's, filter-driven)
- 1: ``evaluation_modes_for_experiments`` (the caller's)
- 1: ``list_workspaces_by_ids``
- 1: ``list_plan_version_plans_by_ids``
- 1: ``list_lesson_periods_by_ids``
- 1: ``count_learners_per_class``
- 1: ``count_diagnostics_per_class_plan``
- 1: ``list_executions_for_experiments``
- 1: ``list_condition_runs_for_executions``
- 1: ``current_artefacts_by_condition_run`` (the C4 base-pack check)
- ``list_all_learners_for_class`` once per class with focal selections
- ``latest_diagnostic_per_student`` once per plan version with focal selections

Total: 10 + O(distinct classes with focals) + O(distinct plan versions with
focals). Constant in N experiments. Every batched repository method returns
empty without touching the database when its id set is empty, so a layer with
nothing to look up costs no round-trip.
"""

from __future__ import annotations

import uuid
from collections import defaultdict
from collections.abc import Callable, Iterable, Mapping, Sequence
from dataclasses import dataclass, field
from typing import TYPE_CHECKING, TypeAlias, TypeVar

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application.ports import ExperimentRepositoryPort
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

    PlanPair: TypeAlias = tuple[PlanVersion, LessonPlan]
    Workspaces: TypeAlias = Mapping[uuid.UUID, TeacherWorkspace]

_Row = TypeVar("_Row")
_Key = TypeVar("_Key")


@dataclass
class ExperimentListPrefetch:
    """Every per-experiment lookup ``list_experiment_views`` needs, pre-fetched.

    Built by ``prefetch_for_list``; consumed by ``experiment_list_assembly``.
    All keys are ids, so assembly is pure dict lookups with no further I/O.
    """

    workspaces_by_id: dict[uuid.UUID, TeacherWorkspace]
    plan_version_plans_by_id: dict[str, PlanPair]
    lesson_periods_by_id: dict[uuid.UUID, LessonPeriod]
    learner_count_by_class: dict[uuid.UUID, int]
    diagnostic_count_by_class_plan: dict[tuple[uuid.UUID, str], int]
    executions_by_experiment: dict[uuid.UUID, list[ExperimentExecution]] = field(
        default_factory=dict
    )
    condition_runs_by_execution: dict[uuid.UUID, list[ExperimentConditionRun]] = field(
        default_factory=dict
    )
    # Keyed by condition-run business id (the run's current pack), resolved via
    # the back-pointer — used by the C4-approval check.
    artefacts_by_condition_run: dict[str, Artefact] = field(default_factory=dict)
    learners_by_class: dict[uuid.UUID, list[LearnerProfile]] = field(default_factory=dict)
    diagnostic_by_student_plan: dict[tuple[str, str], ExitTicketSubmission] = field(
        default_factory=dict
    )


# ===== Selection: which ids does each layer need? (pure, no I/O) =====


def group_by(rows: Iterable[_Row], key: Callable[[_Row], _Key]) -> dict[_Key, list[_Row]]:
    """Rows bucketed under ``key``, each bucket keeping the order the rows arrived in."""
    grouped: dict[_Key, list[_Row]] = defaultdict(list)
    for row in rows:
        grouped[key(row)].append(row)
    return dict(grouped)


def class_of(experiment: Experiment, workspaces: Workspaces) -> uuid.UUID | None:
    """The class an experiment teaches, or ``None`` when its workspace is missing or unassigned."""
    workspace = workspaces.get(experiment.teacher_workspace_id)
    if workspace is None or workspace.term_class_subject is None:
        return None
    return workspace.term_class_subject.class_id


def plan_version_ids(experiments: Sequence[Experiment]) -> set[str]:
    """Plan versions to load. An experiment still awaiting its plan contributes none."""
    return {
        experiment.plan_version_id
        for experiment in experiments
        if experiment.plan_version_id is not None
    }


def lesson_period_ids(
    experiments: Sequence[Experiment], plans: Mapping[str, PlanPair]
) -> set[uuid.UUID]:
    """Lesson periods to load: each plan's, plus the plan-less experiments' own.

    An experiment awaiting its plan carries its lesson period directly, so the
    list view can still name the lesson before any plan exists.
    """
    from_plans = {
        plan.lesson_period_id for _, plan in plans.values() if plan.lesson_period_id is not None
    }
    from_experiments = {
        experiment.lesson_period_id
        for experiment in experiments
        if experiment.lesson_period_id is not None
    }
    return from_plans | from_experiments


def class_ids(experiments: Sequence[Experiment], workspaces: Workspaces) -> set[uuid.UUID]:
    """Classes to count rosters for — every experiment whose workspace resolves."""
    return {
        class_id
        for experiment in experiments
        if (class_id := class_of(experiment, workspaces)) is not None
    }


def class_plan_pairs(
    experiments: Sequence[Experiment], workspaces: Workspaces
) -> set[tuple[uuid.UUID, str]]:
    """(class, plan version) pairs to count diagnostics for.

    Plan-less experiments contribute none — they have nothing to diagnose against.
    """
    return {
        (class_id, experiment.plan_version_id)
        for experiment in experiments
        if experiment.plan_version_id is not None
        and (class_id := class_of(experiment, workspaces)) is not None
    }


def focal_class_ids(experiments: Sequence[Experiment], workspaces: Workspaces) -> set[uuid.UUID]:
    """Classes whose full roster a focal-learner selection needs.

    A selection is only actionable with a plan version to diagnose against, so
    experiments awaiting their plan are excluded here too.
    """
    return {
        class_id
        for experiment in experiments
        if experiment.focal_learner_ids
        and experiment.plan_version_id is not None
        and (class_id := class_of(experiment, workspaces)) is not None
    }


def focal_students_by_plan(
    experiments: Sequence[Experiment], workspaces: Workspaces
) -> dict[str, set[str]]:
    """Selected student ids grouped by the plan version their diagnostic belongs to.

    Experiments sharing a plan version merge into one bucket, which is what keeps
    the diagnostic reads bounded by distinct plans rather than by N.
    """
    by_plan: dict[str, set[str]] = defaultdict(set)
    for experiment in experiments:
        plan_version_id = experiment.plan_version_id
        if not experiment.focal_learner_ids or plan_version_id is None:
            continue
        if class_of(experiment, workspaces) is None:
            continue
        by_plan[plan_version_id].update(experiment.focal_learner_ids)
    return dict(by_plan)


# ===== Reading: one method, one round-trip =====


@dataclass(frozen=True)
class _BatchedReads:
    """The repository, session and experiment set every batched read needs.

    One instance per ``list_experiment_views`` request. Holding the three here
    is what lets ``prefetch_for_list`` read as a chain of reads rather than
    re-threading the same arguments through every layer.
    """

    repository: ExperimentRepositoryPort
    db: AsyncSession
    experiments: Sequence[Experiment]

    async def workspaces(self) -> dict[uuid.UUID, TeacherWorkspace]:
        ids = {experiment.teacher_workspace_id for experiment in self.experiments}
        rows = await self.repository.list_workspaces_by_ids(self.db, list(ids))
        return {row.id: row for row in rows}

    async def plans(self) -> dict[str, PlanPair]:
        rows = await self.repository.list_plan_version_plans_by_ids(
            self.db, list(plan_version_ids(self.experiments))
        )
        return {version.version_id: (version, plan) for version, plan in rows}

    async def lesson_periods(self, plans: Mapping[str, PlanPair]) -> dict[uuid.UUID, LessonPeriod]:
        rows = await self.repository.list_lesson_periods_by_ids(
            self.db, list(lesson_period_ids(self.experiments, plans))
        )
        return {row.id: row for row in rows}

    async def learner_counts(self, workspaces: Workspaces) -> dict[uuid.UUID, int]:
        return await self.repository.count_learners_per_class(
            self.db, class_ids=list(class_ids(self.experiments, workspaces))
        )

    async def diagnostic_counts(self, workspaces: Workspaces) -> dict[tuple[uuid.UUID, str], int]:
        return await self.repository.count_diagnostics_per_class_plan(
            self.db, pairs=list(class_plan_pairs(self.experiments, workspaces))
        )

    async def executions(self) -> list[ExperimentExecution]:
        return await self.repository.list_executions_for_experiments(
            self.db, experiment_db_ids=[experiment.id for experiment in self.experiments]
        )

    async def condition_runs(
        self, executions: Sequence[ExperimentExecution]
    ) -> list[ExperimentConditionRun]:
        return await self.repository.list_condition_runs_for_executions(
            self.db, execution_db_ids=[execution.id for execution in executions]
        )

    async def c4_packs(
        self, condition_runs: Sequence[ExperimentConditionRun]
    ) -> dict[str, Artefact]:
        """Each C4 run's current pack, resolved via ``artefacts.experiment_condition_run_id``."""
        run_ids = [
            run.experiment_condition_run_id
            for run in condition_runs
            if run.condition_code == ConditionCode.C4.value
        ]
        return await self.repository.current_artefacts_by_condition_run(self.db, run_ids)

    async def focal_rosters(self, workspaces: Workspaces) -> dict[uuid.UUID, list[LearnerProfile]]:
        """One roster read per class holding a focal selection."""
        return {
            class_id: list(
                await self.repository.list_all_learners_for_class(self.db, class_id=class_id)
            )
            for class_id in focal_class_ids(self.experiments, workspaces)
        }

    async def focal_diagnostics(
        self, workspaces: Workspaces
    ) -> dict[tuple[str, str], ExitTicketSubmission]:
        """One diagnostic read per plan version holding a focal selection."""
        latest: dict[tuple[str, str], ExitTicketSubmission] = {}
        for plan_id, students in focal_students_by_plan(self.experiments, workspaces).items():
            per_plan = await self.repository.latest_diagnostic_per_student(
                self.db, student_ids=list(students), plan_version_id=plan_id
            )
            for student_id, diagnostic in per_plan.items():
                latest[(student_id, plan_id)] = diagnostic
        return latest


async def prefetch_for_list(
    *,
    repository: ExperimentRepositoryPort,
    db: AsyncSession,
    experiments: Sequence[Experiment],
) -> ExperimentListPrefetch:
    """Issue every batched read ``list_experiment_views`` needs, once each.

    One line per round-trip, in issue order: the lesson periods key off the
    plans, the condition runs off the executions, and the packs off the runs.
    """
    read = _BatchedReads(repository=repository, db=db, experiments=experiments)
    workspaces = await read.workspaces()
    plans = await read.plans()
    lesson_periods = await read.lesson_periods(plans)
    learner_counts = await read.learner_counts(workspaces)
    diagnostic_counts = await read.diagnostic_counts(workspaces)
    executions = await read.executions()
    condition_runs = await read.condition_runs(executions)
    c4_packs = await read.c4_packs(condition_runs)
    rosters = await read.focal_rosters(workspaces)
    diagnostics = await read.focal_diagnostics(workspaces)

    return ExperimentListPrefetch(
        workspaces_by_id=workspaces,
        plan_version_plans_by_id=plans,
        lesson_periods_by_id=lesson_periods,
        learner_count_by_class=learner_counts,
        diagnostic_count_by_class_plan=diagnostic_counts,
        executions_by_experiment=group_by(executions, lambda row: row.experiment_db_id),
        condition_runs_by_execution=group_by(condition_runs, lambda row: row.execution_db_id),
        artefacts_by_condition_run=c4_packs,
        learners_by_class=rosters,
        diagnostic_by_student_plan=diagnostics,
    )
