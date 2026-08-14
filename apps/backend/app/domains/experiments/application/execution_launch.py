"""Launch conditioned generation: a whole experiment, or one failed condition.

Both entrypoints read the same shape — check the launch is allowed, then hand
the work to the worker. What the worker then runs lives in
``conditioned_execution``; per-condition retries live in ``condition_retry``.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable
from dataclasses import dataclass
from datetime import datetime

from app.domains.experiments.application.create_execution import create_execution
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.execution_dispatch import (
    RUN_CONDITIONED_EXECUTION,
    enqueue_condition_retry,
)
from app.domains.experiments.application.launch_policy import (
    ensure_h1_conditions_unfrozen,
    ensure_no_generation_in_flight,
    ensure_plan_is_approved,
)
from app.domains.experiments.application.launch_ports import (
    ExecutionLaunchStore,
    LaunchExperiments,
)
from app.domains.experiments.application.lookups import (
    executions_for_hypothesis,
    experiment_or_error,
)
from app.domains.experiments.domain import ExecutionStatus, Hypothesis
from app.domains.experiments.domain.launch_events import DeliveryState
from app.domains.experiments.infrastructure.models import (
    ExperimentExecution,
    ExperimentLaunchEvent,
)
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject
from app.shared.time import utc_now

ConditionRetryDispatch = Callable[[str, str], None]


@dataclass(frozen=True)
class LaunchExecutionInput:
    """What any transport must supply to start one generation."""

    experiment_id: str
    hypothesis: Hypothesis
    runtime_snapshot: JsonObject | None


@dataclass(frozen=True)
class LaunchExecutionOutput:
    """The attempt a launch created, with nothing a database session is needed to read."""

    id: uuid.UUID
    execution_id: str
    hypothesis: Hypothesis
    attempt_number: int
    status: ExecutionStatus
    runtime_snapshot: JsonObject | None
    error_message: str | None
    error_category: str | None
    created_at: datetime
    updated_at: datetime


class LaunchExecution:
    """Start one generation: H1's C0-C3, or H2's P0/P1 per focal learner.

    The QUEUED execution and its dispatch intent are staged together and committed once,
    so a committed launch always has a recoverable intent. Nothing is published here —
    the relay owns broker I/O, which is what makes a crash after commit survivable.
    """

    def __init__(self, store: ExecutionLaunchStore) -> None:
        self._store = store

    async def __call__(self, request: LaunchExecutionInput) -> LaunchExecutionOutput:
        store = self._store
        experiment = await experiment_or_error(store.experiments, request.experiment_id)
        await ensure_plan_is_approved(store.plan_approvals, experiment)

        prior = await executions_for_hypothesis(
            store.experiments, experiment.id, request.hypothesis
        )
        ensure_no_generation_in_flight(prior)
        if request.hypothesis is Hypothesis.H1:
            await ensure_h1_conditions_unfrozen(store.condition_freezes, prior)

        execution = await create_execution(
            store,
            experiment_db_id=experiment.id,
            hypothesis=request.hypothesis,
            runtime_snapshot=request.runtime_snapshot,
        )
        execution.status = ExecutionStatus.QUEUED
        execution.updated_at = utc_now()
        await store.launch_events.stage_launch_event(_pending_event(execution))
        await store.commit()
        return _to_output(execution)


def _pending_event(execution: ExperimentExecution) -> ExperimentLaunchEvent:
    """The dispatch intent for one QUEUED execution, undelivered until the relay sends it."""
    return ExperimentLaunchEvent(
        launch_event_id=new_public_id(PublicIdPrefix.EXPERIMENT_LAUNCH_EVENT),
        execution_db_id=execution.id,
        # Non-NULL while undelivered: this is what the unique index counts.
        pending_execution_db_id=execution.id,
        dispatch_kind=RUN_CONDITIONED_EXECUTION,
        event_type=RUN_CONDITIONED_EXECUTION,
        payload={"execution_id": execution.execution_id},
        delivery_state=DeliveryState.PENDING,
        attempt_count=0,
        last_error=None,
        created_at=utc_now(),
        delivered_at=None,
    )


def _to_output(execution: ExperimentExecution) -> LaunchExecutionOutput:
    """Copy the staged row's fields out, so no caller holds the row itself."""
    return LaunchExecutionOutput(
        id=execution.id,
        execution_id=execution.execution_id,
        hypothesis=Hypothesis(execution.hypothesis),
        attempt_number=execution.attempt_number,
        status=execution.status,
        runtime_snapshot=execution.runtime_snapshot,
        error_message=execution.error_message,
        error_category=execution.error_category,
        created_at=execution.created_at,
        updated_at=execution.updated_at,
    )


async def retry_condition(
    experiments: LaunchExperiments,
    *,
    experiment_id: str,
    condition_code: str,
    enqueue: ConditionRetryDispatch = enqueue_condition_retry,
) -> ExperimentExecution:
    """Relaunch one FAILED condition on the experiment's latest H1 execution.

    Only that condition regenerates — the worker refuses to touch a frozen,
    succeeded one.
    """
    experiment = await experiment_or_error(experiments, experiment_id)
    h1_executions = await executions_for_hypothesis(experiments, experiment.id, Hypothesis.H1)
    if not h1_executions:
        raise ExperimentApplicationError(404, "no_h1_execution")

    execution = h1_executions[0]
    ensure_no_generation_in_flight([execution])
    enqueue(execution.execution_id, condition_code)
    return execution
