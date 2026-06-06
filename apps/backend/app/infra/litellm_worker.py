"""litellm worker-hygiene shared by the Celery task modules.

Each task module disables litellm telemetry at import time (an ordering-sensitive
header that must run before litellm is first imported, so it stays inline per
module). The logging-worker reset below, by contrast, runs at task start — it is
import-order-independent, so it lives here and the task modules call it.
"""

from __future__ import annotations


def reset_litellm_logging_worker() -> None:
    """Clear litellm's global logging-worker singleton so the per-task loop owns it."""
    try:
        from litellm.litellm_core_utils.logging_worker import GLOBAL_LOGGING_WORKER

        GLOBAL_LOGGING_WORKER._queue = None
        GLOBAL_LOGGING_WORKER._worker_task = None
        GLOBAL_LOGGING_WORKER._sem = None
        GLOBAL_LOGGING_WORKER._running_tasks = set()
    except ImportError:
        pass
