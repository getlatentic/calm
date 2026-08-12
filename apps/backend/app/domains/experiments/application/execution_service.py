"""Execution lifecycle and H1/H2 dispatch.

The conditioned-generation lifecycle: validate the plan-version is approved,
create an ``ExperimentExecution`` row, and dispatch the background Celery task
that materialises each condition run (C0-C3 for H1, P0/P1 per focal learner for
H2). What the worker then runs lives in ``h1_execution`` / ``h2_execution``.

This module still mixes launch policy, row creation and Celery transport; the
split is `docs/refactor-backlog.md` §2.
"""

from __future__ import annotations

from pydantic import ValidationError
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.domain import (
    ConditionRunStatus,
    ExecutionStatus,
    Hypothesis,
)
from app.domains.experiments.infrastructure.models import ExperimentExecution
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.learner_state import LearnerStateService
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView
from app.shared.time import utc_now

# Statuses that mean a generation is still running — a second launch is rejected
# while any execution for the same experiment+hypothesis is in one of these.
_IN_FLIGHT_STATUSES: frozenset[ExecutionStatus] = frozenset(
    {ExecutionStatus.CREATED, ExecutionStatus.QUEUED, ExecutionStatus.RUNNING}
)


class ExecutionApplicationService:
    """Own the execution lifecycle + H1/H2 dispatch + the H2 in-worker run."""

    def __init__(
        self,
        repository: ExperimentRepositoryPort | None = None,
        learner_state_service: LearnerStateService | None = None,
    ) -> None:
        self.repository: ExperimentRepositoryPort = repository or ExperimentRepository()
        self.learner_state_service = learner_state_service or LearnerStateService()

    async def start_execution(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        hypothesis: Hypothesis,
        runtime_snapshot: JsonObject | None,
        focal_case_count: int,
    ) -> ExperimentExecution:
        """Validate the plan, create an Execution row, and dispatch the Celery worker.

        ``focal_case_count`` is accepted for forward compatibility (currently the
        worker rediscovers the selection itself).
        """
        del focal_case_count  # consumed by the worker via repo lookup
        experiment = await self.repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise ExperimentApplicationError(404, "experiment_not_found")
        if experiment.plan_version_id is None:
            raise ExperimentApplicationError(409, "experiment_plan_not_authored")
        plan_version = await self.repository.get_plan_version(db, experiment.plan_version_id)
        if plan_version is None:
            raise ExperimentApplicationError(404, "plan_version_not_found")
        if plan_version.status != PlanVersionStatus.APPROVED:
            raise ExperimentApplicationError(409, "plan_version_not_approved")
        try:
            SessionPlanView.model_validate(plan_version.session_plan)
        except ValidationError as exc:
            raise ExperimentApplicationError(409, "plan_version_session_plan_missing") from exc

        # One generation task per experiment+hypothesis at a time, and H1's
        # C0–C3 conditions are FROZEN once they succeed: the experimental
        # ablation is fixed for reproducibility, and only C4 re-iterates (via
        # the teacher gate). A retry after a *failed* run is still allowed.
        prior = [
            execution
            for execution in await self.repository.list_executions_for_experiment(db, experiment.id)
            if execution.hypothesis == hypothesis.value
        ]
        if any(execution.status in _IN_FLIGHT_STATUSES for execution in prior):
            raise ExperimentApplicationError(409, "generation_already_in_progress")
        if hypothesis is Hypothesis.H1 and await self._h1_conditions_frozen(db, prior):
            # Frozen whether the run fully succeeded OR partially succeeded: any
            # succeeded condition must not be re-rolled. A failed condition is
            # recovered via the per-condition retry, not a fresh full execution.
            raise ExperimentApplicationError(409, "h1_conditions_frozen")

        try:
            execution = await self.repository.save_execution(
                db,
                ExperimentExecution(
                    execution_id=new_public_id(PublicIdPrefix.EXPERIMENT_EXECUTION),
                    experiment_db_id=experiment.id,
                    hypothesis=hypothesis.value,
                    attempt_number=await self.repository.next_attempt_number(
                        db,
                        experiment_db_id=experiment.id,
                        hypothesis=hypothesis,
                    ),
                    status=ExecutionStatus.CREATED,
                    runtime_snapshot=runtime_snapshot,
                    error_message=None,
                    created_at=utc_now(),
                    updated_at=utc_now(),
                ),
            )
        except IntegrityError as exc:
            # A concurrent create won the (experiment, hypothesis, attempt) race —
            # the in-flight check above and the unique constraint disagree only
            # under that race. Treat the loser as "already in progress" (its 409),
            # not a duplicate attempt or a 500.
            await db.rollback()
            raise ExperimentApplicationError(409, "generation_already_in_progress") from exc

        # Mark QUEUED and let the dispatch's own commit persist it BEFORE send_task, so
        # the row the worker reads is already QUEUED and the worker is the SOLE writer of
        # the execution status afterwards. Previously QUEUED was written AFTER dispatch (a
        # second commit): if the worker was fast, that write could land on top of the
        # worker's terminal SUCCEEDED/FAILED and strand the execution at QUEUED forever.
        execution.status = ExecutionStatus.QUEUED
        execution.updated_at = utc_now()
        # H1 and H2 both run through the same conditioned-generation worker; the worker
        # reads the execution's hypothesis to pick C0-C3 vs P0/P1.
        await self._dispatch_conditioned(db=db, execution=execution)
        return execution

    async def retry_condition(
        self,
        *,
        db: AsyncSession,
        experiment_id: str,
        condition_code: str,
    ) -> ExperimentExecution:
        """Dispatch a single-condition retry on the experiment's latest H1 run.

        Only the failed condition regenerates (the runner refuses to touch a
        frozen, succeeded one); a generation already in flight is rejected.
        """
        experiment = await self.repository.get_experiment(db, experiment_id)
        if experiment is None:
            raise ExperimentApplicationError(404, "experiment_not_found")
        h1_executions = [
            execution
            for execution in await self.repository.list_executions_for_experiment(db, experiment.id)
            if execution.hypothesis == Hypothesis.H1.value
        ]
        if not h1_executions:
            raise ExperimentApplicationError(404, "no_h1_execution")
        execution = h1_executions[0]  # latest (list is created_at DESC)
        if execution.status in _IN_FLIGHT_STATUSES:
            raise ExperimentApplicationError(409, "generation_already_in_progress")

        from app.infra.celery_dispatch import enqueue_task

        # Broker down → BrokerUnavailableError propagates to the route as 503 (nothing to undo:
        # the execution is unchanged until the worker claims it).
        enqueue_task(
            "experiments.retry_condition_run", args=[execution.execution_id, condition_code]
        )
        return execution

    async def _h1_conditions_frozen(
        self, db: AsyncSession, prior: list[ExperimentExecution]
    ) -> bool:
        """True if any H1 condition already succeeded (fully or partially).

        A fully-succeeded execution freezes its conditions; a partial one (the
        execution failed but some conditions persisted) freezes the succeeded
        ones too — those must be recovered via per-condition retry, never a fresh
        full generation that would re-roll them.
        """
        if any(execution.status == ExecutionStatus.SUCCEEDED for execution in prior):
            return True
        if not prior:
            return False
        runs = await self.repository.list_condition_runs_for_executions(
            db, [execution.id for execution in prior]
        )
        return any(run.status == ConditionRunStatus.SUCCEEDED for run in runs)

    async def get_execution(
        self,
        *,
        db: AsyncSession,
        execution_id: str,
    ) -> ExperimentExecution:
        """Fetch an execution by id; raise 404 if absent."""
        execution = await self.repository.get_execution(db, execution_id)
        if execution is None:
            raise ExperimentApplicationError(404, "execution_not_found")
        return execution

    async def sync_execution_progress(
        self,
        *,
        db: AsyncSession,
        execution: ExperimentExecution,
    ) -> ExperimentExecution:
        """Read an execution's current state. Conditioned executions own their terminal.

        status (the worker writes it directly), so this is a no-op kept as a seam
        for future reconciliation work.
        """
        del db  # reserved for future reconciliation
        return execution

    async def _dispatch_conditioned(
        self,
        *,
        db: AsyncSession,
        execution: ExperimentExecution,
    ) -> None:
        """Enqueue the background conditioned-generation task on the artefacts queue.

        Spec-faithful conditioned generation (eval-plan §8-23) runs in the worker:
        H1 condition runs (C0-C3) become reproducible ``ExperimentConditionRun`` rows
        with materialised ``PostClassReviewPack`` artefacts; H2 reuses the approved
        C4 base for P0 and personalises P1 per focal learner. The worker re-reads
        the plan version, so no payload is sent. Enqueued by task NAME (not by
        importing the task module) so application -> tasks stays acyclic.
        """
        from app.infra.celery_dispatch import BrokerUnavailableError, enqueue_task

        await db.commit()  # make the execution row visible to the worker
        try:
            enqueue_task("experiments.run_conditioned_execution", args=[execution.execution_id])
        except BrokerUnavailableError:
            # Broker down: mark the execution FAILED rather than strand it at QUEUED (there is
            # no reconcile sweep), then re-raise so the route returns 503. A retry mints a fresh
            # attempt once the broker is back.
            execution.status = ExecutionStatus.FAILED
            execution.error_message = "broker unavailable; generation not dispatched"
            execution.error_category = "dispatch"
            execution.updated_at = utc_now()
            await db.commit()
            raise
