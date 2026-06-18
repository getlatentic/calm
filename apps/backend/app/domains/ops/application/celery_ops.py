"""Celery / broker introspection + task control for the admin ops panel.

Read-only views (workers, queue depths, in-flight tasks) plus task revoke. The
whole Celery control API is blocking and Redis ``llen`` is sync, so callers must
invoke these via ``asyncio.to_thread`` to keep the event loop free.
"""

from __future__ import annotations

import os
import re
import threading
import time
from typing import Any, cast

from app.infra.celery_app import celery_app
from app.infra.redis_client import get_redis_client

# Whether revoking a RUNNING task should also TERMINATE it. Safe only under the prefork pool,
# where terminate kills just the child running that task. Under the solo pool (dev) terminate
# would SIGTERM the WHOLE worker, so this defaults OFF and prod sets it true (its worker runs
# --pool=prefork). The ops process can't see the worker's pool, hence an explicit flag.
_TERMINATE_ON_REVOKE = os.getenv("CELERY_WORKER_TERMINATE_ON_REVOKE", "false").strip().lower() in (
    "1",
    "true",
    "yes",
)

# Queues the worker is expected to consume, plus the default ``celery`` queue —
# surfacing its depth makes the "unconsumed black hole" failure mode visible at a
# glance (a non-zero ``celery`` depth means something is mis-routed).
KNOWN_QUEUES: tuple[str, ...] = ("artefacts", "compiler", "celery")
# Each ``inspector.X()`` is a broadcast that blocks for the WHOLE timeout (it can't
# know how many workers to expect, so it waits out stragglers). Keep it modest — the
# worker is local, so replies are sub-100ms — and amortise the cost with the shared
# snapshot below.
_INSPECT_TIMEOUT = 1.0
_EXECUTION_ID_RE = re.compile(r"EXE-[0-9a-fA-F]+")

# The ops panel polls /health and /tasks every ~5s and BOTH need active+reserved —
# previously 4 + 2 = 6 broadcasts every 5s, with the active/reserved work duplicated.
# Take ONE inspect pass, cache it briefly, and let both views read from it: the
# duplicate work collapses and rapid re-polls (plus the paired /health+/tasks calls)
# hit the cache. Admin-only data a few seconds stale is fine; action lookups pass
# ``fresh=True`` to bypass it.
_SNAPSHOT_TTL = 3.0
_snapshot_lock = threading.Lock()
_snapshot_cache: tuple[float, dict[str, dict[str, Any]]] | None = None


def _inspect_snapshot(*, fresh: bool = False) -> dict[str, dict[str, Any]]:
    """One ping/active/reserved/active_queues broadcast pass, cached for ``_SNAPSHOT_TTL``."""
    global _snapshot_cache
    if not fresh:
        with _snapshot_lock:
            cached = _snapshot_cache
        if cached is not None and time.monotonic() - cached[0] < _SNAPSHOT_TTL:
            return cached[1]
    inspector = celery_app.control.inspect(timeout=_INSPECT_TIMEOUT)
    snapshot = {
        "ping": inspector.ping() or {},
        "active": inspector.active() or {},
        "reserved": inspector.reserved() or {},
        "queues": inspector.active_queues() or {},
    }
    with _snapshot_lock:
        _snapshot_cache = (time.monotonic(), snapshot)
    return snapshot


def worker_health() -> list[dict[str, Any]]:
    """One row per worker: online state, consumed queues, and in-flight counts."""
    snapshot = _inspect_snapshot()
    ping = snapshot["ping"]
    active = snapshot["active"]
    reserved = snapshot["reserved"]
    queues = snapshot["queues"]
    names = set(ping) | set(active) | set(reserved) | set(queues)
    return [
        {
            "name": name,
            "online": name in ping,
            "queues": sorted({q.get("name") for q in queues.get(name, []) if q.get("name")}),
            "active": len(active.get(name, [])),
            "reserved": len(reserved.get(name, [])),
        }
        for name in sorted(names)
    ]


def queue_depths() -> list[dict[str, Any]]:
    """Backlog depth per known queue, read straight from Redis."""
    client = get_redis_client()
    try:
        # llen is sync here (sync Redis client), but its stub types the return as a
        # sync/async union; cast so the int() coercion type-checks.
        return [{"queue": q, "depth": int(cast(int, client.llen(q)) or 0)} for q in KNOWN_QUEUES]
    finally:
        client.close()


def _extract_execution_id(args: Any) -> str | None:
    """Pull the EXE- id out of a task's args (run_conditioned_execution[execution_id])."""
    if isinstance(args, (list, tuple)) and args and isinstance(args[0], str):
        match = _EXECUTION_ID_RE.search(args[0])
        return match.group(0) if match else None
    if isinstance(args, str):
        match = _EXECUTION_ID_RE.search(args)
        return match.group(0) if match else None
    return None


def _flatten(tasks_by_worker: dict[str, list[dict]] | None, state: str) -> list[dict[str, Any]]:
    rows: list[dict[str, Any]] = []
    for worker, tasks in (tasks_by_worker or {}).items():
        for task in tasks:
            args = task.get("args")
            rows.append(
                {
                    "task_id": task.get("id"),
                    "name": task.get("name"),
                    "worker": worker,
                    "state": state,
                    "args": str(args) if args is not None else None,
                    "execution_id": _extract_execution_id(args),
                }
            )
    return rows


def list_tasks(*, fresh: bool = False) -> list[dict[str, Any]]:
    """Every in-flight task across workers: running (active) + prefetched (reserved)."""
    snapshot = _inspect_snapshot(fresh=fresh)
    return _flatten(snapshot["active"], "active") + _flatten(snapshot["reserved"], "reserved")


def find_task_for_execution(execution_id: str) -> str | None:
    """The in-flight task id whose args carry this execution_id, if any.

    Bypasses the snapshot cache (``fresh=True``): cancel/redispatch act on the
    CURRENT task, so a few-seconds-stale view could miss a just-started one.
    """
    for task in list_tasks(fresh=True):
        if task.get("execution_id") == execution_id:
            return task.get("task_id")
    return None


def revoke_task(task_id: str) -> None:
    """Drop the task if it's still queued; running-task termination is pool-dependent.

    Whether a RUNNING task is also terminated is gated by ``CELERY_WORKER_TERMINATE_ON_REVOKE``:

    * solo pool (dev, flag off) — ``terminate=False``: ``terminate=True`` would SIGTERM the WHOLE
      worker (solo has no child), bouncing every reserved task and redelivering them under
      ``acks_late``. A running generation is instead neutralised by the execution-status guard —
      cancel/redispatch flips the status first and the worker's terminal write discards its result.
    * prefork pool (prod, flag on) — ``terminate=True``: this SIGTERMs only the CHILD running the
      task, freeing the slot immediately; the status guard still discards any partial output, and
      the redelivered message is skipped because the status is already terminal.
    """
    celery_app.control.revoke(task_id, terminate=_TERMINATE_ON_REVOKE)
