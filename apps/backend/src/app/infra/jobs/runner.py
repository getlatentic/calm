"""The loop in the API process that runs queued jobs, each in a process of its own.

Every beat it looks at the jobs it is running — a finished process is given back if it
recorded nothing, one past the time limit is stopped, one still starting has its claim
renewed (and is stopped if it takes too long to start, or its claim is gone) — then claims
more while it has free slots. Stopping it stops its jobs and gives them back to be run again
at once.
"""

from __future__ import annotations

import asyncio
import logging
import multiprocessing
import os
import signal
import time
from contextlib import suppress
from ctypes import c_bool
from dataclasses import dataclass
from multiprocessing.connection import wait as wait_for_any
from multiprocessing.process import BaseProcess

from app.config import JobsConfig
from app.infra.jobs.claims import ClaimedJob, JobClaims
from app.infra.jobs.kinds import KINDS
from app.infra.jobs.process import run_job

logger = logging.getLogger(__name__)

#: How often the runner records that it is alive.
_SEEN_EVERY_SECONDS = 10.0
#: How long stopped jobs' processes are given, together, to exit before they are killed.
_STOP_GRACE_SECONDS = 5.0
#: Each claim renewal's time limit; the renewals of starting jobs run side by side.
_RENEW_TIMEOUT_SECONDS = 10.0
#: How soon a renewal that failed is tried again.
_RENEW_RETRY_SECONDS = 5.0


@dataclass
class _Running:
    claimed: ClaimedJob
    process: BaseProcess
    started: float
    #: Set by the process once it renews its own claim; the runner renews it until then.
    #: Shared memory with no lock: a process killed while setting it cannot leave a lock held.
    renewing: c_bool
    #: When the runner next renews the claim, while the process has not taken it over.
    renew_at: float
    #: Whether the process has exited and its group, with any agent it left, been killed.
    group_ended: bool = False
    stopped_for: str | None = None


class Runner:
    """Runs up to ``slots`` jobs at once until stopped."""

    def __init__(self, claims: JobClaims, config: JobsConfig) -> None:
        self._claims = claims
        self._config = config
        self._running: dict[str, _Running] = {}
        self._stopping = asyncio.Event()
        self._spawn = multiprocessing.get_context("spawn")
        self._last_seen = 0.0

    def stop(self) -> None:
        self._stopping.set()

    async def run(self) -> None:
        logger.info("job runner started: %d slots", self._config.slots)
        while not self._stopping.is_set():
            try:
                await self._beat()
            except Exception:  # noqa: BLE001 - a failed beat must not end the loop
                logger.exception("job runner: beat failed")
            try:
                await asyncio.wait_for(self._stopping.wait(), self._config.poll_seconds)
            except TimeoutError:
                pass
        await self._stop_all()

    async def _beat(self) -> None:
        await self._supervise()
        while len(self._running) < self._config.slots and not self._stopping.is_set():
            claimed = await self._claims.claim(excluding=self._running.keys())
            if claimed is None:
                break
            await self._start(claimed)
        if time.monotonic() - self._last_seen >= _SEEN_EVERY_SECONDS:
            await self._claims.seen(slots=self._config.slots, running=len(self._running))
            self._last_seen = time.monotonic()

    async def _start(self, claimed: ClaimedJob) -> None:
        # Starting a process reaps every child that has exited, after which another process may
        # take its id. Each exited job's group is ended now, while its id is still its own.
        for running in self._running.values():
            if not running.group_ended and _exited(running.process):
                _kill(running.process)
                running.group_ended = True
        renewing = self._spawn.RawValue(c_bool, False)
        process = self._spawn.Process(
            target=run_job,
            args=(claimed, KINDS[claimed.kind], self._config, os.getpid(), renewing),
            name=f"job {claimed.job_id}",
        )
        now = time.monotonic()
        await asyncio.to_thread(process.start)
        self._running[claimed.job_id] = _Running(
            claimed, process, now, renewing, now + self._config.heartbeat_seconds
        )
        logger.info("job %s (%s) run %d started", claimed.job_id, claimed.kind, claimed.attempt)

    async def _until_ended(self, seconds: float) -> None:
        """Wait up to ``seconds`` for every running process to end, reaping none of them."""
        sentinels = [running.process.sentinel for running in self._running.values()]
        deadline = time.monotonic() + seconds
        while sentinels and (left := deadline - time.monotonic()) > 0:
            ended = await asyncio.to_thread(_ended_of, sentinels, left)
            sentinels = [sentinel for sentinel in sentinels if sentinel not in ended]

    async def _supervise(self) -> None:
        for job_id, running in list(self._running.items()):
            try:
                await self._look_at(job_id, running)
            except Exception:  # noqa: BLE001 - one job's failure must not skip the others
                logger.exception("job runner: could not look at job %s", job_id)
        starting = [running for running in self._running.values() if self._due(running)]
        held = await asyncio.gather(
            *(self._hold(running) for running in starting), return_exceptions=True
        )
        for running, outcome in zip(starting, held, strict=True):
            if isinstance(outcome, BaseException):
                logger.warning(
                    "job %s: could not renew its claim", running.claimed.job_id, exc_info=outcome
                )

    async def _look_at(self, job_id: str, running: _Running) -> None:
        if not _exited(running.process):
            self._enforce_time_limits(running)
            return
        del self._running[job_id]
        if not running.group_ended:
            _kill(running.process)  # any agent it left running
        await asyncio.to_thread(running.process.join, _STOP_GRACE_SECONDS)
        exit_code = running.process.exitcode
        running.process.close()
        reason = running.stopped_for or f"its process exited with code {exit_code}"
        await self._claims.give_back(running.claimed, reason)

    def _due(self, running: _Running) -> bool:
        """Whether a process that has not yet renewed its own claim needs it renewed now."""
        if running.renewing.value or running.stopped_for is not None:
            return False
        return time.monotonic() >= running.renew_at

    async def _hold(self, running: _Running) -> None:
        """Renew the claim of a process still starting; a failed renewal is retried soon."""
        attempted = time.monotonic()
        running.renew_at = attempted + _RENEW_RETRY_SECONDS
        async with asyncio.timeout(_RENEW_TIMEOUT_SECONDS):
            held = await self._claims.renew(running.claimed)
        if not held:
            self._stop(running, "its claim is no longer this run's")
        running.renew_at = attempted + self._config.heartbeat_seconds

    def _enforce_time_limits(self, running: _Running) -> None:
        elapsed = time.monotonic() - running.started
        start_limit = self._config.start_limit_seconds
        if not running.renewing.value and elapsed > start_limit:
            self._stop(running, f"it did not start within {start_limit}s")
        if elapsed > self._config.time_limit_seconds:
            self._stop(running, f"it ran past the {self._config.time_limit_seconds}s time limit")

    @staticmethod
    def _stop(running: _Running, reason: str) -> None:
        if running.stopped_for is not None:
            return
        running.stopped_for = reason
        logger.error("job %s: %s; stopping it", running.claimed.job_id, reason)
        _kill(running.process)

    async def _stop_all(self) -> None:
        """Stop every running job and give it back, so a restart runs it again at once."""
        for running in self._running.values():
            running.stopped_for = "the runner stopped"
            running.process.terminate()
        await self._until_ended(_STOP_GRACE_SECONDS)
        for running in self._running.values():
            _kill(running.process)  # what is left of it, and any agent it started
        await self._until_ended(_STOP_GRACE_SECONDS)
        await self._supervise()  # gives back each one that ended, unreaped until then
        logger.info("job runner stopped")


def _ended_of(sentinels: list[int], seconds: float) -> list[int]:
    """The sentinels of processes that end within ``seconds``."""
    return [sentinel for sentinel in wait_for_any(sentinels, seconds) if isinstance(sentinel, int)]


def _exited(process: BaseProcess) -> bool:
    """Whether the process has ended, without reaping it, so its id stays its own."""
    return bool(wait_for_any([process.sentinel], 0))


def _kill(process: BaseProcess) -> None:
    """Kill a job's process and the agents it started, which share its process group.

    Only for a process not yet reaped: until then no other process can hold its id, so the
    group named by it is this job's.
    """
    if process.pid is not None:
        with suppress(ProcessLookupError, PermissionError):
            os.killpg(process.pid, signal.SIGKILL)
    process.kill()  # a process killed before it formed its group
