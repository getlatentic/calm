"""Hand generation work to the Celery worker.

Tasks are enqueued by NAME rather than by importing the task module, so
``application -> tasks`` stays acyclic. The worker re-reads the plan version, so
no payload travels with the task.

Publication only, and no longer on the request path: launch stages a durable intent and
EXP-005A's relay calls this. The row the worker reads is already QUEUED, and the worker is
the sole writer of the status afterwards.
"""

from __future__ import annotations

from app.infra.celery_dispatch import enqueue_task
from app.shared.json_types import JsonObject

RUN_CONDITIONED_EXECUTION = "experiments.run_conditioned_execution"


def publish_conditioned_execution(execution_id: str) -> None:
    """Enqueue the conditioned generation for an already committed QUEUED execution."""
    enqueue_task(RUN_CONDITIONED_EXECUTION, args=[execution_id])


def enqueue_condition_retry(execution_id: str, condition_code: str) -> None:
    """Enqueue the regeneration of one failed condition on an existing execution.

    Nothing is committed first and nothing needs undoing: the execution is
    unchanged until the worker claims it, so a broker outage propagates to the
    route as a 503 and leaves no trace.
    """
    enqueue_task("experiments.retry_condition_run", args=[execution_id, condition_code])


def publish_launch_event(event_type: str, payload: JsonObject) -> None:
    """Publish one relayed launch intent by the task name the event carries."""
    enqueue_task(event_type, args=[payload["execution_id"]])
