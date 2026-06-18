from __future__ import annotations

import os

from celery import Celery
from celery.signals import worker_process_init
from dotenv import load_dotenv

from app.infra.redis_client import get_redis_url

load_dotenv(override=False)


@worker_process_init.connect
def _configure_dspy_runtime(**_kwargs: object) -> None:
    """Register the replay recorder on the worker's global dspy callbacks.

    The API process wires the recorder in ``app.main``; the Celery worker never
    imports it, so worker-run generations (every experiment condition, base pack,
    student pack) would otherwise call the LLM with no recorder attached and leave
    no replay trace. Configuring it here makes worker generations traceable too.
    """
    import dspy

    from app.config import CONFIG
    from app.domains.replay.application import GenerationReplayRecorder
    from app.infra.dspy_lm import build_dspy_lm

    callbacks = list(getattr(dspy.settings, "callbacks", []) or [])
    if CONFIG.replay_logging and not any(
        isinstance(cb, GenerationReplayRecorder) for cb in callbacks
    ):
        callbacks.append(GenerationReplayRecorder())
    dspy.configure(lm=build_dspy_lm(), callbacks=callbacks)


@worker_process_init.connect
def _dispose_inherited_db_pools(**_kwargs: object) -> None:
    """Drop DB connections inherited across ``fork`` so each prefork child is fork-safe.

    Under the ``prefork`` pool (production) each worker child is ``fork``ed from the parent,
    inheriting the module-level SQLAlchemy engines and their open MySQL sockets. Sharing a
    socket across processes corrupts the protocol; the async pool's connections are also bound
    to the parent's (now-dead) event loop. ``dispose(close=False)`` abandons the inherited
    connections WITHOUT closing them (closing would disturb the parent's live sockets), so the
    child opens its own on first use. Harmless on the solo pool (dev): it fires once in the main
    process and the freshly-disposed pools simply reconnect on demand. (``run_in_worker`` then
    keeps each task loop-safe by disposing again per task.)
    """
    from app.db.session import engine, sync_engine

    # AsyncEngine wraps a sync Engine that owns the pool; disposing that pool (close=False) is a
    # pure, synchronous reference-drop — no event loop or socket I/O needed.
    engine.sync_engine.dispose(close=False)
    sync_engine.dispose(close=False)


def _celery_url(env_key: str) -> str:
    return os.getenv(env_key, get_redis_url())


celery_app = Celery(
    "plan_to_tutor",
    broker=_celery_url("CELERY_BROKER_URL"),
    backend=_celery_url("CELERY_RESULT_BACKEND"),
)
# Poison-message bound: how many times a durable task may be claimed (delivered) before the
# claim declares it poison and marks the row FAILED instead of re-running. acks_late redelivers
# a worker-crashing task forever otherwise — one bad task would wedge the single solo worker for
# everyone. 3 tolerates a transient crash/deploy mid-task while still bounding a true poison loop.
MAX_TASK_DELIVERIES = 3

celery_app.conf.task_track_started = True
# Fail FAST when publishing to a down broker so an API enqueue becomes a quick 503
# (via enqueue_task -> BrokerUnavailableError) rather than hanging the request: a short
# connect timeout + a couple of brief publish retries (~<1s total) instead of the default
# long retry loop.
celery_app.conf.task_publish_retry_policy = {
    "max_retries": 2,
    "interval_start": 0,
    "interval_step": 0.2,
    "interval_max": 0.2,
}
# The worker consumes only `compiler,artefacts`. Celery's built-in default queue
# is `celery`, which nothing consumes — so any task without an explicit route is
# published into a black hole and silently lost (a condition retry stuck there
# stranded an execution in `queued`, 2026-06-16). Make `artefacts` the default so
# an un-routed task is at worst processed (or visibly logged as unregistered),
# never dropped.
celery_app.conf.task_default_queue = "artefacts"
celery_app.conf.task_routes = {
    "experiments.run_conditioned_execution": {"queue": "artefacts"},
    "experiments.retry_condition_run": {"queue": "artefacts"},
    "assessments.generate_student_pack": {"queue": "artefacts"},
    "assessments.synthetic_students": {"queue": "artefacts"},
    "evaluation.synthetic_rate": {"queue": "artefacts"},
    "evaluation.synthetic_teacher": {"queue": "artefacts"},
    "evaluation.synthetic_loop": {"queue": "artefacts"},
}
# ``acks_late`` (on the experiment tasks) acks a message only AFTER the task finishes, so the
# Redis broker re-delivers any message not acked within ``visibility_timeout`` — kombu's default
# is just 3600s, and a long LLM generation (no task time-limit; litellm's per-call default is
# 6000s) can exceed it. Today that redelivery is harmless: the single ``--pool=solo`` worker runs
# the copy AFTER the original, and ``_claim_execution`` skips the now-terminal execution. But under
# ANY >1-worker topology (the deploy guide invites "scale by running more worker units") the two
# copies run concurrently — duplicate generation racing the claim/clear. Set it well above the
# worst-case task wall-time on BOTH the broker and the result backend (both use Redis), so
# correctness no longer depends on the one-solo-worker invariant.
_VISIBILITY_TIMEOUT_SECONDS = 6 * 60 * 60  # 6h, comfortably above any single generation
celery_app.conf.broker_transport_options = {
    "visibility_timeout": _VISIBILITY_TIMEOUT_SECONDS,
    # Bound how long a publish waits to OPEN a broker connection, so a down broker fails the
    # enqueue in ~2s (→ 503) instead of hanging. Connection-open only — not the worker's
    # long blocking BLPOP, which uses the transport's own polling.
    "socket_connect_timeout": 2,
}
celery_app.conf.result_backend_transport_options = {
    "visibility_timeout": _VISIBILITY_TIMEOUT_SECONDS
}
# One reserved message at a time PER child: a worker running long LLM tasks gains nothing from
# prefetching, and a prefetched-but-unstarted message sits unacked under ``acks_late`` — it could
# itself hit ``visibility_timeout`` and be redelivered as a duplicate reservation. Under prefork
# this is per child, so a concurrency=N worker still reserves N (one each), not N×prefetch.
celery_app.conf.worker_prefetch_multiplier = 1
# Hard per-task wall-time ceiling. Enforced only by the PREFORK pool (production) — the parent
# SIGKILLs a child that runs past it; the killed task is redelivered (acks_late +
# reject_on_worker_lost) and the claim takes over, so a genuinely hung task is bounded and then
# poison-FAILED after MAX_TASK_DELIVERIES rather than pinning a worker forever. (No effect on the
# solo dev pool, which has no child to kill — a no-op there, harmless.) No soft limit: its
# SIGUSR1-raised exception is unreliable across ``run_in_worker``'s nested event loop, and the
# hard kill + existing redelivery/poison recovery is deterministic.
#
# Sizing: must sit ABOVE the legitimate worst case and BELOW visibility_timeout. A task makes
# ≤ ~16 LLM calls (drift-guarded) each capped at the 300s litellm timeout → ≤ ~80 min worst case;
# real runs are minutes. 2h leaves generous headroom over that yet stays well under the 6h
# visibility_timeout (so a kill+redelivery never overlaps a visibility re-delivery).
TASK_HARD_TIME_LIMIT_SECONDS = 2 * 60 * 60  # 2h
celery_app.conf.task_time_limit = TASK_HARD_TIME_LIMIT_SECONDS
celery_app.autodiscover_tasks(
    [
        "app.domains.experiments",
        "app.domains.assessments",
        "app.domains.evaluation",
    ]
)

# Register every ORM model so the worker can resolve relationship() string
# targets (e.g. LessonPeriod -> CurriculumSubtopic) before mappers configure.
# Imported last so celery_app is fully defined before the model chain loads.
import app.db.metadata  # noqa: E402,F401
