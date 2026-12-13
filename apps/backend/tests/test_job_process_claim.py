"""A job's process holds its claim before its handler runs, and stops before the claim lapses.

The claim and watch threads run here in the test's own thread against a fake clock, with
production timings: a 120 s lease renewed every 30 s.
"""

from __future__ import annotations

import os
import threading
import uuid
from ctypes import c_bool

import pytest
from sqlalchemy.exc import OperationalError

from app.config import JobsConfig
from app.infra.jobs import process
from app.infra.jobs.claims import ClaimedJob
from app.infra.jobs.kinds import JobKind
from app.infra.jobs.models import JobState

CONFIG = JobsConfig(lease_seconds=120, heartbeat_seconds=30)
CLAIMED = ClaimedJob(uuid.uuid4(), "J-1", "tests.kind", [], 1)


class _Stopped(BaseException):
    """Ends a thread function's loop in a test; no ``except Exception`` catches it."""


class _Clock:
    """Stands in for ``time``: sleeping moves the clock on at once."""

    def __init__(self) -> None:
        self.now = 0.0

    def monotonic(self) -> float:
        return self.now

    def sleep(self, seconds: float) -> None:
        self.now += seconds


class _Os:
    """Stands in for ``os``: the runner is there until ``runner_leaves_at``."""

    def __init__(self, clock: _Clock, runner_leaves_at: float = float("inf")) -> None:
        self._clock = clock
        self._leaves_at = runner_leaves_at

    def getppid(self) -> int:
        return os.getpid() if self._clock.now < self._leaves_at else 1

    def setpgrp(self) -> None:
        """The test's own process keeps its group."""


class _MySqlError(Exception):
    """Like pymysql's errors: the server's code first, then its message."""


def _end(code: int, *, runner_gone: bool = False) -> None:
    raise SystemExit("runner gone" if runner_gone else code)


@pytest.fixture
def clock(monkeypatch: pytest.MonkeyPatch) -> _Clock:
    fake = _Clock()
    monkeypatch.setattr(process, "time", fake)
    monkeypatch.setattr(process, "os", _Os(fake))
    monkeypatch.setattr(process, "_end", _end)
    return fake


def _keep_claim(
    monkeypatch: pytest.MonkeyPatch, clock: _Clock, outcomes: list[bool | Exception]
) -> tuple[list[float], process._Deadline, bool, bool]:
    """Run the claim thread through ``outcomes``: renewal times, deadline, runner told, held."""
    tried: list[float] = []
    left = iter(outcomes)

    def renew(_claimed: ClaimedJob, lease_seconds: int) -> bool:
        assert lease_seconds == CONFIG.lease_seconds
        tried.append(clock.now)
        outcome = next(left, None)
        if outcome is None:
            raise _Stopped
        if isinstance(outcome, Exception):
            raise outcome
        return outcome

    monkeypatch.setattr(process, "_renew", renew)
    renewing = c_bool(False)
    deadline = process._Deadline()
    claim_held = threading.Event()
    with pytest.raises(_Stopped):
        process._keep_claim(CLAIMED, CONFIG, renewing, deadline, claim_held)
    return tried, deadline, renewing.value, claim_held.is_set()


def _down() -> OperationalError:
    return OperationalError("UPDATE jobs", {}, ConnectionError("database down"))


def test_the_claim_is_renewed_at_once_then_every_heartbeat(
    monkeypatch: pytest.MonkeyPatch, clock: _Clock
) -> None:
    tried, deadline, told, claim_held = _keep_claim(monkeypatch, clock, [True, True])

    assert tried == [0, 30, 60]
    assert deadline.at == 30 + 120 - 30, "one heartbeat before the last lease set lapses"
    assert told and claim_held


def test_a_failed_renewal_is_retried_and_keeps_the_earlier_deadline(
    monkeypatch: pytest.MonkeyPatch, clock: _Clock
) -> None:
    tried, deadline, _, _ = _keep_claim(monkeypatch, clock, [True, _down(), _down(), True])

    assert tried == [0, 30, 32, 34, 64]
    assert deadline.at == 34 + 120 - 30


def test_nothing_is_told_until_a_renewal_works(
    monkeypatch: pytest.MonkeyPatch, clock: _Clock
) -> None:
    _, deadline, told, claim_held = _keep_claim(monkeypatch, clock, [_down(), _down()])

    assert deadline.at == float("inf"), "the runner holds the claim until then"
    assert not told and not claim_held


def test_a_claim_taken_by_another_run_ends_the_process(
    monkeypatch: pytest.MonkeyPatch,
    clock: _Clock,  # noqa: ARG001 - the fixture ends with a raise
) -> None:
    monkeypatch.setattr(process, "_renew", lambda *_: False)

    with pytest.raises(SystemExit) as stopped:
        process._keep_claim(CLAIMED, CONFIG, c_bool(False), process._Deadline(), threading.Event())

    assert stopped.value.code == 0


def test_the_process_stops_at_its_deadline_whatever_a_renewal_is_doing(clock: _Clock) -> None:
    deadline = process._Deadline()
    deadline.at = 90.0  # a renewal started at 0 and is blocked; the watch does not wait on it

    with pytest.raises(SystemExit) as stopped:
        process._watch(CLAIMED, CONFIG, os.getpid(), deadline)

    assert (stopped.value.code, clock.now) == (1, 90.0)


def test_the_process_stops_once_its_runner_is_gone(
    monkeypatch: pytest.MonkeyPatch, clock: _Clock
) -> None:
    monkeypatch.setattr(process, "os", _Os(clock, runner_leaves_at=10))

    with pytest.raises(SystemExit) as stopped:
        process._watch(CLAIMED, CONFIG, os.getpid(), process._Deadline())

    assert (stopped.value.code, clock.now) == ("runner gone", 10.0)


def test_a_job_whose_record_meets_a_passing_database_error_is_given_back(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    def lost(*_: object, **__: object) -> None:
        raise OperationalError("UPDATE jobs", {}, _MySqlError(1213, "Deadlock found"))

    monkeypatch.setattr(process, "_record", lost)
    monkeypatch.setattr(process, "_end", _end)

    with pytest.raises(SystemExit) as stopped:
        process._finish(CLAIMED, JobState.SUCCEEDED)

    assert stopped.value.code == 1


def test_a_job_ends_its_process_once_it_has_recorded_how_it_ended(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    recorded: list[JobState] = []
    monkeypatch.setattr(process, "_record", lambda _claimed, state, **_: recorded.append(state))
    monkeypatch.setattr(process, "_end", _end)

    with pytest.raises(SystemExit) as stopped:
        process._finish(CLAIMED, JobState.SUCCEEDED)

    assert (recorded, stopped.value.code) == ([JobState.SUCCEEDED], 0)


def test_a_result_that_cannot_be_stored_is_recorded_as_a_failure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    recorded: list[tuple[JobState, str | None]] = []

    def record(_claimed: object, state: JobState, **outcome: str | None) -> None:
        if state is JobState.SUCCEEDED:
            raise TypeError("Object of type set is not JSON serializable")
        recorded.append((state, outcome.get("error")))

    monkeypatch.setattr(process, "_record", record)
    monkeypatch.setattr(process, "_end", _end)

    with pytest.raises(SystemExit) as stopped:
        process._finish(CLAIMED, JobState.SUCCEEDED, result={"kept": "x"})

    assert stopped.value.code == 0
    assert recorded == [
        (
            JobState.FAILED,
            "its outcome could not be recorded: Object of type set is not JSON serializable",
        )
    ]


def test_a_result_the_database_refuses_is_recorded_as_a_failure(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    recorded: list[JobState] = []

    def record(_claimed: object, state: JobState, **_: object) -> None:
        if state is JobState.SUCCEEDED:
            raise OperationalError("UPDATE jobs", {}, _MySqlError(3140, "Invalid JSON text"))
        recorded.append(state)

    monkeypatch.setattr(process, "_record", record)
    monkeypatch.setattr(process, "_end", _end)

    with pytest.raises(SystemExit) as stopped:
        process._finish(CLAIMED, JobState.SUCCEEDED, result={"score": float("nan")})

    assert (stopped.value.code, recorded) == (0, [JobState.FAILED])


def test_the_handler_runs_only_once_the_process_holds_the_claim(
    monkeypatch: pytest.MonkeyPatch,
    clock: _Clock,  # noqa: ARG001 - keeps the test's own group
) -> None:
    order: list[str] = []
    handed: list[threading.Event] = []

    async def handler() -> None:
        order.append("handler")

    monkeypatch.setattr(process, "_keep_claim", lambda *args: handed.append(args[-1]))
    monkeypatch.setattr(process, "_watch", lambda *_: None)
    monkeypatch.setattr(process, "_prepare_process", lambda: None)
    monkeypatch.setattr(process, "_handler", lambda _path: handler)
    monkeypatch.setattr(process, "_record", lambda *_, **__: order.append("recorded"))
    job = threading.Thread(
        target=process.run_job,
        args=(CLAIMED, JobKind("tests.unused:handler"), CONFIG, os.getpid(), c_bool(False)),
    )

    job.start()
    job.join(timeout=0.5)
    assert job.is_alive() and order == [], "the handler waits for the claim"
    handed[0].set()
    job.join(timeout=5)

    assert order == ["handler", "recorded"]
