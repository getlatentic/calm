"""Launch conditioned generation: a whole experiment, or one failed condition.

Both entrypoints read the same shape — check the launch is allowed, then hand
the work to the worker. What the worker then runs lives in
``conditioned_execution``; per-condition retries live in ``condition_retry``.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application.create_execution import create_execution
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.execution_dispatch import (
    dispatch_conditioned_execution,
    enqueue_condition_retry,
)
from app.domains.experiments.application.launch_policy import (
    ensure_h1_conditions_unfrozen,
    ensure_no_generation_in_flight,
    ensure_plan_is_approved,
)
from app.domains.experiments.application.lookups import (
    executions_for_hypothesis,
    experiment_or_error,
)
from app.domains.experiments.application.ports import ExperimentRepositoryPort
from app.domains.experiments.domain import ExecutionStatus, Hypothesis
from app.domains.experiments.infrastructure.models import ExperimentExecution
from app.shared.json_types import JsonObject
from app.shared.time import utc_now

ConditionedDispatch = Callable[[AsyncSession, ExperimentExecution], Awaitable[None]]
ConditionRetryDispatch = Callable[[str, str], None]


async def start_execution(
    repository: ExperimentRepositoryPort,
    db: AsyncSession,
    *,
    experiment_id: str,
    hypothesis: Hypothesis,
    runtime_snapshot: JsonObject | None,
    dispatch: ConditionedDispatch = dispatch_conditioned_execution,
) -> ExperimentExecution:
    """Start one generation: H1's C0–C3, or H2's P0/P1 per focal learner."""
    experiment = await experiment_or_error(repository, db, experiment_id)
    await ensure_plan_is_approved(repository, db, experiment)

    prior = await executions_for_hypothesis(repository, db, experiment.id, hypothesis)
    ensure_no_generation_in_flight(prior)
    if hypothesis is Hypothesis.H1:
        await ensure_h1_conditions_unfrozen(repository, db, prior)

    execution = await create_execution(
        repository,
        db,
        experiment_db_id=experiment.id,
        hypothesis=hypothesis,
        runtime_snapshot=runtime_snapshot,
    )
    # QUEUED is written here and persisted by the dispatch's own commit, so the row the
    # worker reads is already QUEUED. Written AFTER dispatch instead, a fast worker's
    # terminal SUCCEEDED/FAILED loses to it and the execution strands at QUEUED forever.
    execution.status = ExecutionStatus.QUEUED
    execution.updated_at = utc_now()
    await dispatch(db, execution)
    return execution


async def retry_condition(
    repository: ExperimentRepositoryPort,
    db: AsyncSession,
    *,
    experiment_id: str,
    condition_code: str,
    enqueue: ConditionRetryDispatch = enqueue_condition_retry,
) -> ExperimentExecution:
    """Relaunch one FAILED condition on the experiment's latest H1 execution.

    Only that condition regenerates — the worker refuses to touch a frozen,
    succeeded one.
    """
    experiment = await experiment_or_error(repository, db, experiment_id)
    h1_executions = await executions_for_hypothesis(repository, db, experiment.id, Hypothesis.H1)
    if not h1_executions:
        raise ExperimentApplicationError(404, "no_h1_execution")

    execution = h1_executions[0]
    ensure_no_generation_in_flight([execution])
    enqueue(execution.execution_id, condition_code)
    return execution
