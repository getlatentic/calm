"""A job's process renews its claim from its start, before it prepares to run the handler."""

from __future__ import annotations

import multiprocessing
import os
import threading
import uuid

import pytest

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


def _keep_claim(monkeypatch: pytest.MonkeyPatch, alive_for: int) -> tuple[list[int], bool]:
    renewals: list[int] = []

    def renew(_claimed: ClaimedJob, lease_seconds: int) -> bool:
        renewals.append(lease_seconds)
        return True

    monkeypatch.setattr(process, "_renew", renew)
    monkeypatch.setattr(process, "os", _Runner(os.getpid(), alive_for))
    monkeypatch.setattr(process, "_WATCH_SECONDS", 0.01)
    renewing = multiprocessing.get_context("spawn").Event()
    claimed = ClaimedJob(uuid.uuid4(), "J-1", "tests.kind", [], 1)
    config = JobsConfig(lease_seconds=120, heartbeat_seconds=30)

    with pytest.raises(SystemExit, match="1"):
        process._keep_claim(claimed, config, os.getpid(), renewing)
    return renewals, renewing.is_set()


def test_the_process_renews_its_claim_at_once_and_tells_the_runner(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    assert _keep_claim(monkeypatch, alive_for=1) == ([120], True)


def test_a_process_whose_runner_is_gone_never_renews(monkeypatch: pytest.MonkeyPatch) -> None:
    assert _keep_claim(monkeypatch, alive_for=0) == ([], False)
