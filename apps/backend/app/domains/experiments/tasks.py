"""Register Celery transport entrypoints for experiment worker use cases."""

from celery import Task

from app.infra.celery_app import celery_app
from app.infra.litellm_worker import disable_litellm_telemetry, reset_litellm_logging_worker
from app.infra.worker_async import run_in_worker


@celery_app.task(name="experiments.retry_condition_run", acks_late=True, reject_on_worker_lost=True)
def retry_condition_run(execution_id: str, condition_code: str) -> None:
    """Run one failed-condition retry in an isolated worker event loop."""
    disable_litellm_telemetry()
    reset_litellm_logging_worker()

    from app.domains.experiments.application.condition_retry import retry_failed_condition

    run_in_worker(retry_failed_condition(execution_id, condition_code))


@celery_app.task(
    bind=True,
    name="experiments.run_conditioned_execution",
    acks_late=True,
    reject_on_worker_lost=True,
)
def run_conditioned_execution(self: Task, execution_id: str) -> None:
    """Run one conditioned execution in an isolated worker event loop."""
    disable_litellm_telemetry()
    reset_litellm_logging_worker()

    from app.domains.experiments.application.conditioned_execution import (
        conduct_conditioned_execution,
    )

    # The broker only restores a message once its previous owner is gone, which is
    # what entitles the claim to take over an execution still marked RUNNING.
    redelivered = bool((self.request.delivery_info or {}).get("redelivered"))
    run_in_worker(conduct_conditioned_execution(execution_id, redelivered=redelivered))


@celery_app.task(name="experiments.reconcile_launch_events", acks_late=True)
def reconcile_launch_events(batch_size: int = 50) -> None:
    """Recover abandoned claims and publish whatever launch intents are still pending.

    Scheduled rather than triggered: the intents this drains were committed by a request
    that deliberately published nothing, so nothing else would ever send them.
    """
    disable_litellm_telemetry()
    reset_litellm_logging_worker()

    from app.domains.experiments.infrastructure.launch_relay_wiring import (
        reconcile_launch_events_once,
    )

    run_in_worker(reconcile_launch_events_once(batch_size))
