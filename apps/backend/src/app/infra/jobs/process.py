"""The process a job runs in, from start to recorded outcome.

Each job gets a fresh interpreter (``spawn``): nothing is inherited from the API process —
no database sockets, no event loop, no LLM client state — and the runner can stop exactly
this job by stopping this process.

Until the process first renews the job's claim itself, the runner renews it: starting an
interpreter and importing the app can take longer than a lease on a loaded machine. From the
start of ``run_job``, a thread renews the claim at once and then every heartbeat, and tells
the runner it has taken over. The process exits on its own when its claim is gone (the job
was cancelled, or another runner took it after a lapse), when the runner that started it has
died, or when it has failed to renew for so long that its lease is about to lapse. So no job
outlives the runner responsible for it, or runs beside a later run of itself.
"""

from __future__ import annotations

import importlib
import logging
import math
import os
import threading
import time
from collections.abc import Awaitable, Callable
from datetime import timedelta
from multiprocessing.synchronize import Event

from calm.json_types import JsonObject
from sqlalchemy import create_engine

from app.config import CONFIG, JobsConfig
from app.db.session import SYNC_DATABASE_URL, sync_engine
from app.domains.generation_log.infrastructure.event_sink import database_generation_log
from app.infra.jobs.claims import ClaimedJob, held
from app.infra.jobs.kinds import JobKind
from app.infra.jobs.models import JobState
from app.infra.worker_async import run_in_worker
from app.shared.time import utc_now

logger = logging.getLogger(__name__)

#: How often the claim thread checks that the runner is still there, and retries a renewal.
_WATCH_SECONDS = 2.0
#: Each claim renewal's time limit, so a dead network cannot stall the thread.
_RENEW_TIMEOUT_SECONDS = 10

#: The claim thread's own connection. Created lazily, and only ever used in a job's process.
_claim_engine = create_engine(
    SYNC_DATABASE_URL,
    pool_size=1,
    max_overflow=0,
    pool_pre_ping=True,
    connect_args={
        "connect_timeout": _RENEW_TIMEOUT_SECONDS,
        "read_timeout": _RENEW_TIMEOUT_SECONDS,
        "write_timeout": _RENEW_TIMEOUT_SECONDS,
    },
)


def run_job(
    claimed: ClaimedJob, kind: JobKind, config: JobsConfig, runner_pid: int, renewing: Event
) -> None:
    """Run one job and record how it ended; the runner reads an exit without one as a crash.

    The runner hands over the kind and its timings, so this process runs what the runner
    resolved rather than looking anything up again.
    """
    watch = threading.Thread(
        target=_keep_claim, args=(claimed, config, runner_pid, renewing), daemon=True
    )
    watch.start()
    _prepare_process()
    try:
        handler = _handler(kind.handler)
        rerun = {"redelivered": claimed.rerun} if kind.told_of_rerun else {}
        result = run_in_worker(handler(*claimed.args, **rerun))
    except Exception as error:
        logger.exception("job %s (%s) failed", claimed.job_id, claimed.kind)
        _record(claimed, JobState.FAILED, error=_described(error))
        return
    _record(claimed, JobState.SUCCEEDED, result=result)


def _described(error: Exception) -> str:
    """What a caller reads: a domain error's own detail code, or the exception as it was.

    A task group wraps the error that ended it in a group of one; the error inside is the one
    a reader needs, so the wrapping is taken off.
    """
    while isinstance(error, ExceptionGroup) and len(error.exceptions) == 1:
        error = error.exceptions[0]
    detail = getattr(error, "detail", None)
    return (detail if isinstance(detail, str) else f"{type(error).__name__}: {error}")[:4000]


def _prepare_process() -> None:
    """What every job needs before its handler is imported: logging, LLM calls recorded."""
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s %(message)s")
    from app.infra.litellm_worker import disable_litellm_telemetry, reset_litellm_logging_worker

    disable_litellm_telemetry()
    reset_litellm_logging_worker()

    import dspy
    from calm_dspy.log_recorder import GenerationLogRecorder
    from calm_dspy.models.lm import build_dspy_lm

    import app.db.metadata  # noqa: F401  (registers every ORM model; mappers need them all)

    callbacks = [GenerationLogRecorder(database_generation_log())] if CONFIG.log_model_calls else []
    dspy.configure(lm=build_dspy_lm(), callbacks=callbacks)


def _handler(path: str) -> Callable[..., Awaitable[JsonObject | None]]:
    module, function = path.split(":")
    handler: Callable[..., Awaitable[JsonObject | None]] = getattr(
        importlib.import_module(module), function
    )
    return handler


def _keep_claim(claimed: ClaimedJob, config: JobsConfig, runner_pid: int, renewing: Event) -> None:
    """Renew the claim at once and every heartbeat; end the process once it is not this job's.

    A renewal that fails is retried every few seconds. Until the first one works the runner
    holds the claim; after that, if none works before the lease is within one heartbeat of
    lapsing, the process stops, so another runner never re-runs the job beside it.
    """
    renewed_at = -math.inf
    while True:
        if os.getppid() != runner_pid:
            logger.error("job %s: its runner is gone; stopping", claimed.job_id)
            os._exit(1)
        if time.monotonic() - renewed_at >= config.heartbeat_seconds:
            attempted = time.monotonic()
            if _renewed(claimed, config, renewed_at):
                renewed_at = attempted
                renewing.set()
        time.sleep(min(_WATCH_SECONDS, config.heartbeat_seconds))


def _renewed(claimed: ClaimedJob, config: JobsConfig, renewed_at: float) -> bool:
    """Renew once; stop the process if the job is not this run's, or its lease is nearly out."""
    try:
        held_still = _renew(claimed, config.lease_seconds)
    except Exception:  # noqa: BLE001 - any database failure is retried while the lease lasts
        logger.warning("job %s: could not renew its claim", claimed.job_id, exc_info=True)
        lapses = renewed_at + config.lease_seconds  # -inf until the first renewal works
        if math.isfinite(lapses) and time.monotonic() >= lapses - config.heartbeat_seconds:
            logger.error("job %s: its lease is about to lapse; stopping", claimed.job_id)
            os._exit(1)
        return False
    if not held_still:
        logger.warning("job %s: no longer held by this run; stopping", claimed.job_id)
        os._exit(0)
    return True


def _renew(claimed: ClaimedJob, lease_seconds: int) -> bool:
    lease = utc_now() + timedelta(seconds=lease_seconds)
    with _claim_engine.begin() as connection:
        renewed = connection.execute(held(claimed).values(lease_expires_at=lease))
    return renewed.rowcount == 1


def _record(
    claimed: ClaimedJob,
    state: JobState,
    *,
    error: str | None = None,
    result: JsonObject | None = None,
) -> None:
    with sync_engine.begin() as connection:
        connection.execute(
            held(claimed).values(
                state=state,
                last_error=error,
                result=result,
                active_subject=None,
                lease_expires_at=None,
                finished_at=utc_now(),
            )
        )
