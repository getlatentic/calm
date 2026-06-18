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
# One reserved message at a time: a single solo worker running long LLM tasks gains nothing from
# prefetching, and a prefetched-but-unstarted message sits unacked under ``acks_late`` — it could
# itself hit ``visibility_timeout`` and be redelivered as a duplicate reservation.
celery_app.conf.worker_prefetch_multiplier = 1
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
