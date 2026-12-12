"""The process a job runs in, from start to recorded outcome.

Each job gets a fresh interpreter (``spawn``): nothing is inherited from the API process —
no database sockets, no event loop, no LLM client state — and the runner can stop exactly
this job by stopping this process.

Until the process first renews the job's claim itself, the runner renews it: starting an
interpreter and importing the app can take longer than a lease on a loaded machine. From the
start of ``run_job``, a thread renews the claim at once and then every heartbeat, and tells
the runner it has taken over; the handler runs only after that first renewal. A second
thread ends the process when the runner that started it has died, or when no renewal has
worked for so long that the lease is within one heartbeat of lapsing — however long a
renewal in flight takes. A renewal that finds the claim gone (the job was cancelled, or
another runner took it after a lapse) ends the process too. So no job outlives the runner
responsible for it, or runs beside a later run of itself. The process leads a process group
of its own, so the agents its handler starts end with it, however it ends.
"""

from __future__ import annotations

import importlib
import logging
import math
import os
import signal
import sys
import threading
import time
from collections.abc import Awaitable, Callable
from contextlib import suppress
from ctypes import c_bool
from datetime import timedelta
from typing import NoReturn

from calm.json_types import JsonObject
from sqlalchemy import Engine, create_engine
from sqlalchemy.exc import DBAPIError

from app.config import CONFIG, JobsConfig
from app.db.session import SYNC_DATABASE_URL
from app.domains.generation_log.infrastructure.event_sink import database_generation_log
from app.infra.jobs.claims import ClaimedJob, held, lease_from_now
from app.infra.jobs.kinds import JobKind
from app.infra.jobs.models import JobState
from app.infra.worker_async import run_in_worker
from app.shared.time import utc_now

logger = logging.getLogger(__name__)

#: How often the watch thread checks the runner and the lease, and a failed renewal is retried.
_WATCH_SECONDS = 2.0
#: The time limit of each statement on the job's row, so a dead network cannot stall the
#: claim thread or leave a finished job unrecorded.
_ROW_TIMEOUT_SECONDS = 10


#: How long recording waits for an answer: past InnoDB's 50 s lock wait, so a row another
#: transaction holds a while is waited for rather than given up on and the job run again.
_RECORD_READ_TIMEOUT_SECONDS = 60


def _row_engine(read_timeout: int) -> Engine:
    """A one-connection engine for the job's own row; it connects on first use."""
    return create_engine(
        SYNC_DATABASE_URL,
        pool_size=1,
        max_overflow=0,
        pool_pre_ping=True,
        connect_args={
            "connect_timeout": _ROW_TIMEOUT_SECONDS,
            "read_timeout": read_timeout,
            "write_timeout": _ROW_TIMEOUT_SECONDS,
        },
    )


#: The claim thread's connection, and the one that records how the job ended.
_claim_engine = _row_engine(_ROW_TIMEOUT_SECONDS)
_record_engine = _row_engine(_RECORD_READ_TIMEOUT_SECONDS)


def run_job(
    claimed: ClaimedJob, kind: JobKind, config: JobsConfig, runner_pid: int, renewing: c_bool
) -> None:
    """Run one job and record how it ended; the runner reads an exit without one as a crash.

    The runner hands over the kind and its timings, so this process runs what the runner
    resolved rather than looking anything up again.
    """
    os.setpgrp()  # the agents this job starts join its group, so they end with it
    deadline = _Deadline()
    claim_held = threading.Event()
    threading.Thread(
        target=_keep_claim, args=(claimed, config, renewing, deadline, claim_held), daemon=True
    ).start()
    threading.Thread(
        target=_watch, args=(claimed, config, runner_pid, deadline), daemon=True
    ).start()
    _prepare_process()
    claim_held.wait()
    run_in_worker(_run_and_record(claimed, kind))


async def _run_and_record(claimed: ClaimedJob, kind: JobKind) -> None:
    """Run the handler and record how it ended, before its event loop closes.

    Closing the loop would wait for worker threads the handler left busy, so the job is
    recorded, and the process ended, before it closes.
    """
    try:
        handler = _handler(kind.handler)
        rerun = {"redelivered": claimed.rerun} if kind.told_of_rerun else {}
        result = await handler(*claimed.args, **rerun)
    except Exception as error:
        logger.exception("job %s (%s) failed", claimed.job_id, claimed.kind)
        _finish(claimed, JobState.FAILED, error=_described(error))
        return
    _finish(claimed, JobState.SUCCEEDED, result=result)


def _finish(
    claimed: ClaimedJob,
    state: JobState,
    *,
    result: JsonObject | None = None,
    error: str | None = None,
) -> None:
    """Record how the job ended, then end the process.

    A handler may leave threads busy, or agents running; ending at once stops them writing
    after the job, and its subject, are free for another run.
    """
    try:
        _record(claimed, state, result=result, error=error)
    except Exception as unrecordable:  # noqa: BLE001 - sorted below
        if not _refused_outcome(unrecordable):
            logger.exception("job %s: could not record how it ended", claimed.job_id)
            _flush_output()
            _end(1)  # the runner gives the job back, to run again
        logger.exception("job %s: its outcome cannot be stored", claimed.job_id)
        _record_failure(claimed, f"its outcome could not be recorded: {unrecordable}")
    _flush_output()
    _end(0)


#: MySQL's answers to a value it will not store: invalid JSON (such as NaN), data too long for
#: its column, a value wrong for its column, a JSON document too deep, a statement larger than
#: max_allowed_packet.
_REFUSED_VALUE_CODES = frozenset({3140, 1406, 1366, 3157, 1153})


def _refused_outcome(error: Exception) -> bool:
    """Whether storing the outcome fails whenever it is tried, so running again cannot help.

    A value Python cannot send (not JSON) or MySQL will not take is refused; a lost connection,
    a deadlock or a lock wait passes, and the job is given back instead.
    """
    if not isinstance(error, DBAPIError):
        return True  # raised before the statement reached the database
    code = error.orig.args[0] if error.orig is not None and error.orig.args else None
    return code in _REFUSED_VALUE_CODES


def _flush_output() -> None:
    """Write out what the job printed, which ``os._exit`` would drop.

    Only from the main thread, once the handler is done: a flush waits for any write to the
    stream under way, which a watch thread ending the process must never do.
    """
    for stream in (sys.stdout, sys.stderr):
        with suppress(Exception):
            stream.flush()


def _record_failure(claimed: ClaimedJob, error: str) -> None:
    """Record the job as failed, or, if even that cannot be written, end for the runner."""
    try:
        _record(claimed, JobState.FAILED, error=error)
    except Exception:  # noqa: BLE001 - the runner gives the job back once this process exits
        logger.exception("job %s: could not record its failure", claimed.job_id)
        _flush_output()
        _end(1)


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


class _Deadline:
    """When the process must stop unless a renewal works first. Only the claim thread sets it."""

    def __init__(self) -> None:
        self.at = math.inf


def _keep_claim(
    claimed: ClaimedJob,
    config: JobsConfig,
    renewing: c_bool,
    deadline: _Deadline,
    claim_held: threading.Event,
) -> None:
    """Renew the claim at once and every heartbeat, retrying a renewal that fails.

    Each renewal that works moves the deadline to one heartbeat before the lease it set
    lapses, counted from before the call, and tells the runner and the handler it holds.
    """
    while True:
        attempted = time.monotonic()
        if not _renewed(claimed, config):
            time.sleep(min(_WATCH_SECONDS, config.heartbeat_seconds))
            continue
        deadline.at = attempted + config.lease_seconds - config.heartbeat_seconds
        renewing.value = True
        claim_held.set()
        time.sleep(max(0.0, attempted + config.heartbeat_seconds - time.monotonic()))


def _renewed(claimed: ClaimedJob, config: JobsConfig) -> bool:
    """Renew once; end the process if the job is no longer this run's."""
    try:
        held_still = _renew(claimed, config.lease_seconds)
    except Exception:  # noqa: BLE001 - any database failure is retried until the deadline
        logger.warning("job %s: could not renew its claim", claimed.job_id, exc_info=True)
        return False
    if not held_still:
        logger.warning("job %s: no longer held by this run; stopping", claimed.job_id)
        _end(0)
    return True


def _watch(claimed: ClaimedJob, config: JobsConfig, runner_pid: int, deadline: _Deadline) -> None:
    """End the process once its runner is gone or its deadline has passed."""
    while True:
        if os.getppid() != runner_pid:
            logger.error("job %s: its runner is gone; stopping", claimed.job_id)
            _end(1, runner_gone=True)
        if time.monotonic() >= deadline.at:
            logger.error("job %s: its lease is about to lapse; stopping", claimed.job_id)
            _end(1)
        time.sleep(min(_WATCH_SECONDS, config.heartbeat_seconds))


def _end(code: int, *, runner_gone: bool = False) -> NoReturn:
    """End this process with ``code``.

    The runner kills the agents this process started, which share its process group, once it
    sees the exit. With the runner gone nobody will, so one SIGKILL to the group ends them all
    at once, this process too.
    """
    if runner_gone:
        with suppress(OSError):
            os.killpg(0, signal.SIGKILL)
    os._exit(code)


def _renew(claimed: ClaimedJob, lease_seconds: int) -> bool:
    lease = lease_from_now(timedelta(seconds=lease_seconds))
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
    with _record_engine.begin() as connection:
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
