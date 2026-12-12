"""A runner that claims a job again after its lease lapsed ends the earlier run first."""

from __future__ import annotations

import asyncio
import uuid
from ctypes import c_bool
from typing import cast

from app.config import JobsConfig
from app.infra.jobs.claims import ClaimedJob, JobClaims
from app.infra.jobs.runner import Runner, _Running

_KIND = "experiments.retry_condition_run"


class _Process:
    """A job's process that dies when killed, unless it is stuck."""

    def __init__(self, name: str, log: list[str], *, stuck: bool = False) -> None:
        self.name = name
        self.pid: int | None = None
        self.exitcode: int | None = None
        self._log = log
        self._stuck = stuck

    def start(self) -> None:
        self._log.append(f"start {self.name}")

    def kill(self) -> None:
        self._log.append(f"kill {self.name}")
        if not self._stuck:
            self.exitcode = -9

    def join(self, timeout: float | None = None) -> None:
        assert timeout is not None, "a join never waits without limit"

    def is_alive(self) -> bool:
        return self.exitcode is None

    def close(self) -> None:
        self._log.append(f"close {self.name}")


class _Spawn:
    def __init__(self, log: list[str]) -> None:
        self._log = log

    def RawValue(self, _type: type[c_bool], value: bool) -> c_bool:  # noqa: N802 - multiprocessing's name
        return c_bool(value)

    def Process(self, **_: object) -> _Process:  # noqa: N802 - multiprocessing's name
        return _Process("run 2", self._log)


class _Claims:
    def __init__(self, log: list[str]) -> None:
        self._log = log

    async def give_back(self, claimed: ClaimedJob, reason: str) -> None:
        self._log.append(f"give back run {claimed.attempt}: {reason}")


def _runner_with_earlier_run(log: list[str], *, stuck: bool) -> tuple[Runner, ClaimedJob]:
    runner = Runner(cast(JobClaims, _Claims(log)), JobsConfig())
    runner._spawn = _Spawn(log)  # type: ignore[assignment]
    job = uuid.uuid4()
    first = ClaimedJob(job, "J-1", _KIND, [], 1)
    earlier = _Process("run 1", log, stuck=stuck)
    runner._running["J-1"] = _Running(first, earlier, 0.0, c_bool(False), 0.0)  # type: ignore[arg-type]
    return runner, ClaimedJob(job, "J-1", _KIND, [], 2)


def test_an_earlier_run_is_ended_before_the_new_run_starts() -> None:
    log: list[str] = []
    runner, again = _runner_with_earlier_run(log, stuck=False)

    asyncio.run(runner._start(again))

    assert log == ["kill run 1", "close run 1", "start run 2"]
    assert runner._running["J-1"].claimed.attempt == 2


def test_a_new_run_is_given_back_while_the_earlier_one_will_not_end() -> None:
    log: list[str] = []
    runner, again = _runner_with_earlier_run(log, stuck=True)

    asyncio.run(runner._start(again))

    assert log == ["kill run 1", "give back run 2: its earlier run here would not stop"]
    assert runner._running["J-1"].claimed.attempt == 1, "the earlier run is still watched"
