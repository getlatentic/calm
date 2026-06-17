"""Single seam for enqueueing Celery tasks, so a broker outage is a clean 503.

`celery_app.send_task` raises ``celery.exceptions.OperationalError`` (kombu's, re-raised)
when it can't reach the broker. Left unguarded that surfaces as a 500 at whatever route
triggered the enqueue. Routing every API-triggered dispatch through ``enqueue_task`` turns
that into a typed ``BrokerUnavailableError`` — mapped to HTTP 503 by the handler in
``app.main`` (try again) and catchable by callers that pre-created a tracked row so they can
mark it failed instead of stranding it. The publish retry policy is bounded (a couple of fast
retries) so a down broker fails in well under a second rather than hanging the request.
"""

from __future__ import annotations

from collections.abc import Sequence

from celery.exceptions import OperationalError


class BrokerUnavailableError(Exception):
    """The Celery broker could not be reached to enqueue a task (maps to HTTP 503)."""

    def __init__(self, task_name: str) -> None:
        super().__init__(f"broker unavailable; could not enqueue {task_name!r}")
        self.task_name = task_name


def enqueue_task(
    name: str,
    *,
    args: Sequence[object] | None = None,
    queue: str | None = None,
) -> None:
    """Publish a task by name, raising ``BrokerUnavailableError`` if the broker is down.

    A thin wrapper over ``celery_app.send_task``; the only behaviour it adds is mapping the
    transport connection error to our typed error. Connection errors are re-raised by Celery
    as ``OperationalError``; ``ConnectionError``/``OSError`` are caught too in case a transport
    surfaces the raw socket error.
    """
    from app.infra.celery_app import celery_app

    try:
        celery_app.send_task(name, args=list(args or []), queue=queue)
    except (OperationalError, ConnectionError, OSError) as exc:
        raise BrokerUnavailableError(name) from exc
