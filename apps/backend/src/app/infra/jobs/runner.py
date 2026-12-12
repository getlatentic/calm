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
#: Each claim renewal's time limit, so one slow call cannot stall the runner's other jobs.
_RENEW_TIMEOUT_SECONDS = 10.0


@dataclass
class _Running:
    claimed: ClaimedJob
    process: BaseProcess
    started: float
    #: Set by the process once it renews its own claim; the runner renews it until then.
    #: Shared memory with no lock: a process killed while setting it cannot leave a lock held.
    renewing: c_bool
    renewed: float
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
            claimed = await self._claims.claim()
            if claimed is None:
                break
            await self._start(claimed)
        if time.monotonic() - self._last_seen >= _SEEN_EVERY_SECONDS:
            await self._claims.seen(slots=self._config.slots, running=len(self._running))
            self._last_seen = time.monotonic()

    async def _start(self, claimed: ClaimedJob) -> None:
        stale = self._running.get(claimed.job_id)
        if stale is not None:
            if not await self._ended(stale):
                await self._claims.give_back(claimed, "its earlier run here would not stop")
                return
            del self._running[claimed.job_id]
            stale.process.close()
        renewing = self._spawn.RawValue(c_bool, False)
        process = self._spawn.Process(
            target=run_job,
            args=(claimed, KINDS[claimed.kind], self._config, os.getpid(), renewing),
            name=f"job {claimed.job_id}",
        )
        now = time.monotonic()
        await asyncio.to_thread(process.start)
        self._running[claimed.job_id] = _Running(claimed, process, now, renewing, now)
        logger.info("job %s (%s) run %d started", claimed.job_id, claimed.kind, claimed.attempt)

    @staticmethod
    async def _ended(stale: _Running) -> bool:
        """End an earlier run of a job this runner has claimed again; False if it lives on."""
        logger.error(
            "job %s: claimed again while run %d was still here; stopping it",
            stale.claimed.job_id,
            stale.claimed.attempt,
        )
        stale.stopped_for = stale.stopped_for or "its job was claimed again"
        _kill(stale.process)
        await asyncio.to_thread(stale.process.join, _STOP_GRACE_SECONDS)
        return not stale.process.is_alive()

    async def _supervise(self) -> None:
        for job_id, running in list(self._running.items()):
            try:
                await self._look_at(job_id, running)
            except Exception:  # noqa: BLE001 - one job's failure must not skip the others
                logger.exception("job runner: could not look at job %s", job_id)

    async def _look_at(self, job_id: str, running: _Running) -> None:
        if running.process.is_alive():
            self._enforce_time_limits(running)
            await self._hold_while_starting(running)
            return
        del self._running[job_id]
        _kill(running.process)  # any agent it started and left behind
        exit_code = running.process.exitcode
        running.process.close()
        reason = running.stopped_for or f"its process exited with code {exit_code}"
        await self._claims.give_back(running.claimed, reason)

    async def _hold_while_starting(self, running: _Running) -> None:
        """Renew the claim of a process that has not yet renewed it itself."""
        if running.renewing.value or running.stopped_for is not None:
            return
        if time.monotonic() - running.renewed < self._config.heartbeat_seconds:
            return
        attempted = time.monotonic()
        async with asyncio.timeout(_RENEW_TIMEOUT_SECONDS):
            held = await self._claims.renew(running.claimed)
        if not held:
            self._stop(running, "its claim is no longer this run's")
        running.renewed = attempted  # a renewal that failed is tried again on the next beat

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
        deadline = time.monotonic() + _STOP_GRACE_SECONDS
        for running in self._running.values():
            left = max(0.0, deadline - time.monotonic())
            await asyncio.to_thread(running.process.join, left)
        for running in self._running.values():
            _kill(running.process)
            await asyncio.to_thread(running.process.join, _STOP_GRACE_SECONDS)
        await self._supervise()
        logger.info("job runner stopped")


def _kill(process: BaseProcess) -> None:
    """Kill a job's process and the agents it started, which share its process group."""
    if process.pid is not None:
        with suppress(ProcessLookupError, PermissionError):
            os.killpg(process.pid, signal.SIGKILL)
    if process.exitcode is None:
        process.kill()  # a process killed before it formed its group
