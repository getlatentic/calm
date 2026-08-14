"""Launch conditioned generation: a whole experiment, or one failed condition.

Both entrypoints read the same shape — check the launch is allowed, then hand
the work to the worker. What the worker then runs lives in
``conditioned_execution``; per-condition retries live in ``condition_retry``.
"""

from __future__ import annotations

from collections.abc import Callable

from app.domains.experiments.application.create_execution import create_execution
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.execution_dispatch import (
    enqueue_condition_retry,
    publish_conditioned_execution,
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
from app.domains.experiments.infrastructure.models import ExperimentExecution
from app.infra.celery_dispatch import BrokerUnavailableError
from app.shared.json_types import JsonObject
from app.shared.time import utc_now

ConditionedPublication = Callable[[str], None]
ConditionRetryDispatch = Callable[[str, str], None]


async def start_execution(
    store: ExecutionLaunchStore,
    *,
    experiment_id: str,
    hypothesis: Hypothesis,
    runtime_snapshot: JsonObject | None,
    publish: ConditionedPublication = publish_conditioned_execution,
) -> ExperimentExecution:
    """Start one generation: H1's C0–C3, or H2's P0/P1 per focal learner."""
    experiment = await experiment_or_error(store.experiments, experiment_id)
    await ensure_plan_is_approved(store.plan_approvals, experiment)

    prior = await executions_for_hypothesis(store.experiments, experiment.id, hypothesis)
    ensure_no_generation_in_flight(prior)
    if hypothesis is Hypothesis.H1:
        await ensure_h1_conditions_unfrozen(store.condition_freezes, prior)

    execution = await create_execution(
        store,
        experiment_db_id=experiment.id,
        hypothesis=hypothesis,
        runtime_snapshot=runtime_snapshot,
    )
    # QUEUED is committed before the message is published, so the row the worker reads is
    # already QUEUED. Committed after publication instead, a fast worker's terminal
    # SUCCEEDED/FAILED loses to it and the execution strands at QUEUED forever.
    execution.status = ExecutionStatus.QUEUED
    execution.updated_at = utc_now()
    await store.commit()

    try:
        publish(execution.execution_id)
    except BrokerUnavailableError:
        await _mark_dispatch_failed(store, execution)
        raise
    return execution


async def _mark_dispatch_failed(
    store: ExecutionLaunchStore, execution: ExperimentExecution
) -> None:
    """Record a launch the broker never accepted.

    There is no reconcile sweep until EXP-005B, so an execution left at QUEUED would
    strand. A retry mints a fresh attempt once the broker is back.
    """
    execution.status = ExecutionStatus.FAILED
    execution.error_message = "broker unavailable; generation not dispatched"
    execution.error_category = "dispatch"
    execution.updated_at = utc_now()
    await store.commit()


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
