"""A runner never claims a job it still has a process for, nor kills an id it let go."""

from __future__ import annotations

import os
from collections.abc import Collection
from ctypes import c_bool
from multiprocessing.context import SpawnContext
from multiprocessing.process import BaseProcess
from types import SimpleNamespace
from typing import cast

import pytest

from app.config import JobsConfig
from app.infra.jobs.claims import ClaimedJob, JobClaims
from app.infra.jobs.kinds import KINDS
from app.infra.jobs.runner import Runner, _Running

pytestmark = pytest.mark.asyncio


class _Claims:
    """Records what each claim was told to leave alone; there is never a job to claim."""

    def __init__(self) -> None:
        self.excluded: list[set[str]] = []

    async def claim(self, excluding: Collection[str] = ()) -> ClaimedJob | None:
        self.excluded.append(set(excluding))
        return None

    async def seen(self, *, slots: int, running: int) -> None:
        return None


async def test_a_beat_leaves_alone_the_jobs_the_runner_is_running(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    claims = _Claims()
    runner = Runner(cast(JobClaims, claims), JobsConfig(slots=3))
    runner._running["J-1"] = cast(_Running, object())

    async def look_at_nothing() -> None:
        return None

    monkeypatch.setattr(runner, "_supervise", look_at_nothing)

    await runner._beat()

    assert claims.excluded == [{"J-1"}]


class _Ended:
    """An exited job process: its sentinel reads as ready, and it records each kill."""

    def __init__(self) -> None:
        reading, writing = os.pipe()
        os.close(writing)
        self.sentinel = reading
        self.pid: int | None = None
        self.killed = 0

    def kill(self) -> None:
        self.killed += 1


class _Spawn:
    """Starts nothing."""

    def RawValue(self, *_: object) -> object:  # noqa: N802 - the multiprocessing name
        return object()

    def Process(self, **_: object) -> object:  # noqa: N802 - the multiprocessing name
        return SimpleNamespace(start=lambda: None)


async def test_starting_a_job_first_ends_the_group_of_each_exited_one() -> None:
    runner = Runner(cast(JobClaims, _Claims()), JobsConfig(slots=3))
    runner._spawn = cast(SpawnContext, _Spawn())
    ended = _Ended()
    earlier = _Running(
        cast(ClaimedJob, SimpleNamespace(job_id="J-1")),
        cast(BaseProcess, ended),
        0.0,
        cast(c_bool, object()),
        0.0,
    )
    runner._running["J-1"] = earlier

    claimed = SimpleNamespace(job_id="J-2", kind=next(iter(KINDS)), attempt=1)
    await runner._start(cast(ClaimedJob, claimed))
    os.close(ended.sentinel)

    assert ended.killed == 1 and earlier.group_ended
