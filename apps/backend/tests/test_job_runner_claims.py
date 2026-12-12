"""A runner never claims a job it still has a process for."""

from __future__ import annotations

from collections.abc import Collection
from typing import cast

import pytest

from app.config import JobsConfig
from app.infra.jobs.claims import ClaimedJob, JobClaims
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
