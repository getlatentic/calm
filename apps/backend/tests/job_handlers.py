"""Job handlers for the runner's tests: each leaves a trace in a file its test reads.

They run in the job's own process, so a file is the one thing both sides can see.
"""

from __future__ import annotations

import asyncio
import os
import time
from dataclasses import dataclass
from pathlib import Path

from app.infra.jobs.kinds import JobKind


def _note(path: str, line: str) -> None:
    with Path(path).open("a", encoding="utf-8") as trace:
        trace.write(f"{line}\n")


async def record(path: str) -> dict[str, str]:
    _note(path, "ran")
    return {"trace": path}


async def record_rerun(path: str, *, redelivered: bool) -> None:
    _note(path, f"rerun={redelivered}")


async def raise_error(path: str) -> None:
    _note(path, "ran")
    raise ValueError("the handler failed")


async def refuse(path: str) -> None:
    from app.domains.experiments.application.errors import ExperimentApplicationError

    _note(path, "ran")
    raise ExperimentApplicationError(409, "approve_the_lesson_note_first")


async def die(path: str) -> None:
    _note(path, "ran")
    os._exit(3)


async def hang(path: str) -> None:
    _note(path, "ran")
    await asyncio.sleep(3600)


async def hang_telling_pid(path: str) -> None:
    _note(path, f"pid={os.getpid()}")
    await asyncio.sleep(3600)


async def hang_with_agent(path: str) -> None:
    """Start a child process, as a harness starts an agent, then hang."""
    agent = await asyncio.create_subprocess_exec("sleep", "3600")
    _note(path, f"agent={agent.pid}")
    await asyncio.sleep(3600)


async def leave_agent(path: str) -> None:
    """Start a child process, as a harness starts an agent, and return without stopping it."""
    agent = await asyncio.create_subprocess_exec("sleep", "3600")
    _note(path, f"agent={agent.pid}")


def _arrive(kind: JobKind, seconds: float) -> JobKind:
    time.sleep(seconds)
    return kind


@dataclass(frozen=True)
class SlowToArrive(JobKind):
    """A kind that takes ``seconds`` to reach the job's process, before ``run_job`` starts.

    It stands in for an interpreter slow to start and import the app on a loaded machine.
    """

    seconds: float = 0.0

    def __reduce__(self) -> tuple[object, tuple[JobKind, float]]:
        plain = JobKind(self.handler, self.runs, self.told_of_rerun)
        return _arrive, (plain, self.seconds)
