"""A runner that claims a job again after its lease lapsed ends the earlier run first."""

from __future__ import annotations

import asyncio
import uuid
from ctypes import c_bool
from typing import cast

from app.config import JobsConfig
from app.infra.jobs.claims import ClaimedJob, JobClaims
from app.infra.jobs.runner import Runner, _Running


class _Process:
    def __init__(self, name: str, log: list[str]) -> None:
        self.name = name
        self._log = log

    def start(self) -> None:
        self._log.append(f"start {self.name}")

    def kill(self) -> None:
        self._log.append(f"kill {self.name}")

    def join(self, _timeout: float | None = None) -> None:
        self._log.append(f"join {self.name}")

    def close(self) -> None:
        self._log.append(f"close {self.name}")


class _Spawn:
    def __init__(self, log: list[str]) -> None:
        self._log = log

    def RawValue(self, _type: type[c_bool], value: bool) -> c_bool:  # noqa: N802 - multiprocessing's name
        return c_bool(value)

    def Process(self, **_: object) -> _Process:  # noqa: N802 - multiprocessing's name
        return _Process("run 2", self._log)


def test_an_earlier_run_of_a_job_claimed_again_is_ended_before_the_new_run_starts() -> None:
    log: list[str] = []
    runner = Runner(cast(JobClaims, object()), JobsConfig())
    runner._spawn = _Spawn(log)  # type: ignore[assignment]
    job = uuid.uuid4()
    first = ClaimedJob(job, "J-1", "experiments.retry_condition_run", [], 1)
    again = ClaimedJob(job, "J-1", "experiments.retry_condition_run", [], 2)
    runner._running["J-1"] = _Running(first, _Process("run 1", log), 0.0, c_bool(False), 0.0)  # type: ignore[arg-type]

    asyncio.run(runner._start(again))

    assert log == ["kill run 1", "join run 1", "close run 1", "start run 2"]
    assert runner._running["J-1"].claimed.attempt == 2
