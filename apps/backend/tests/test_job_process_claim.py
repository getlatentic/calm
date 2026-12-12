"""A job's process renews its claim from its start, before it prepares to run the handler."""

from __future__ import annotations

import multiprocessing
import os
import threading
import uuid
from collections.abc import Callable

import pytest
from sqlalchemy.exc import OperationalError

from app.config import JobsConfig
from app.infra.jobs import process
from app.infra.jobs.claims import ClaimedJob
from app.infra.jobs.kinds import JobKind


def test_the_claim_is_renewed_while_the_process_is_still_preparing(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    renewing = threading.Event()

    def watching(*_: object) -> None:
        renewing.set()

    def preparing() -> None:
        assert renewing.wait(timeout=5), "the claim thread had not started"
        raise RuntimeError("prepared")

    monkeypatch.setattr(process, "_keep_claim", watching)
    monkeypatch.setattr(process, "_prepare_process", preparing)
    claimed = ClaimedJob(uuid.uuid4(), "J-1", "tests.kind", [], 1)
    config = JobsConfig(slots=1, poll_seconds=0.2, lease_seconds=6, heartbeat_seconds=1)

    with pytest.raises(RuntimeError, match="prepared"):
        process.run_job(
            claimed,
            JobKind("tests.job_handlers:hang_telling_pid"),
            config,
            os.getpid(),
            multiprocessing.get_context("spawn").Event(),
        )


class _Runner:
    """Stands in for ``os`` in the process: the runner is there for ``alive_for`` checks."""

    def __init__(self, pid: int, alive_for: int) -> None:
        self._pid = pid
        self._checks_left = alive_for

    def getppid(self) -> int:
        self._checks_left -= 1
        return self._pid if self._checks_left >= 0 else 1

    def _exit(self, code: int) -> None:
        raise SystemExit(code)


def _keep_claim(
    monkeypatch: pytest.MonkeyPatch,
    alive_for: int,
    renew: Callable[[ClaimedJob, int], bool] | None = None,
    config: JobsConfig | None = None,
) -> tuple[list[int], bool, int]:
    """Run the claim thread until it stops the process: renewals tried, runner told, exit code."""
    renewals: list[int] = []

    def counted(claimed: ClaimedJob, lease_seconds: int) -> bool:
        renewals.append(lease_seconds)
        return renew(claimed, lease_seconds) if renew else True

    monkeypatch.setattr(process, "_renew", counted)
    monkeypatch.setattr(process, "os", _Runner(os.getpid(), alive_for))
    monkeypatch.setattr(process, "_WATCH_SECONDS", 0.01)
    renewing = multiprocessing.get_context("spawn").Event()
    claimed = ClaimedJob(uuid.uuid4(), "J-1", "tests.kind", [], 1)

    with pytest.raises(SystemExit) as stopped:
        process._keep_claim(
            claimed,
            config or JobsConfig(lease_seconds=120, heartbeat_seconds=30),
            os.getpid(),
            renewing,
        )
    return renewals, renewing.is_set(), int(stopped.value.code or 0)


def test_the_process_renews_its_claim_at_once_and_tells_the_runner(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    assert _keep_claim(monkeypatch, alive_for=1) == ([120], True, 1)


def test_a_process_whose_runner_is_gone_never_renews(monkeypatch: pytest.MonkeyPatch) -> None:
    assert _keep_claim(monkeypatch, alive_for=0) == ([], False, 1)


def test_a_renewal_that_fails_is_tried_again_at_once(monkeypatch: pytest.MonkeyPatch) -> None:
    failures = iter([True])

    def flaky(_claimed: ClaimedJob, _lease_seconds: int) -> bool:
        if next(failures, False):
            raise OperationalError("UPDATE jobs", {}, ConnectionError("database restarting"))
        return True

    # Runner checks: the failed try, the retry that works, one quiet tick, then it is gone.
    assert _keep_claim(monkeypatch, alive_for=3, renew=flaky) == ([120, 120], True, 1)


def test_a_process_that_cannot_renew_stops_before_its_lease_lapses(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    tries = iter([True])

    def then_down(_claimed: ClaimedJob, _lease_seconds: int) -> bool:
        if next(tries, False):
            return True
        raise OperationalError("UPDATE jobs", {}, ConnectionError("database down"))

    runner = 10_000  # far more checks than the lease lasts: the runner is there throughout
    renewals, told, code = _keep_claim(
        monkeypatch,
        alive_for=runner,
        renew=then_down,
        config=JobsConfig(lease_seconds=2, heartbeat_seconds=1),
    )

    assert (renewals, told, code) == ([2, 2], True, 1)
    assert process.os.getppid() == os.getpid(), "it stopped for its lease, not a gone runner"
