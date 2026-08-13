"""Hand generation work to the Celery worker.

Tasks are enqueued by NAME rather than by importing the task module, so
``application -> tasks`` stays acyclic. The worker re-reads the plan version, so
no payload travels with the task.
"""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.domain import ExecutionStatus
from app.domains.experiments.infrastructure.models import ExperimentExecution
from app.infra.celery_dispatch import BrokerUnavailableError, enqueue_task
from app.shared.time import utc_now


async def dispatch_conditioned_execution(db: AsyncSession, execution: ExperimentExecution) -> None:
    """Commit the execution row, then enqueue the conditioned generation for it.

    The commit lands first so the row the worker reads is already QUEUED and the
    worker is the sole writer of the status afterwards.
    """
    await db.commit()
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


def enqueue_condition_retry(execution_id: str, condition_code: str) -> None:
    """Enqueue the regeneration of one failed condition on an existing execution.

    Nothing is committed first and nothing needs undoing: the execution is
    unchanged until the worker claims it, so a broker outage propagates to the
    route as a 503 and leaves no trace.
    """
    enqueue_task("experiments.retry_condition_run", args=[execution_id, condition_code])
