"""Guard on ``LaunchExecution``:

- Only ONE generation per experiment+hypothesis may be in flight at a time —
  a second launch while one is queued/running/created is rejected (409).
- H1's C0–C3 conditions are FROZEN once they succeed: the ablation is fixed
  for reproducibility, and only C4 re-iterates via the teacher gate. So a new
  H1 launch after a succeeded H1 run is rejected (409). H2 is not frozen.

Both rejections must fire BEFORE anything is committed or published, so these
tests need no worker and no database.
"""

from __future__ import annotations

import uuid
from types import SimpleNamespace
from typing import Any

import pytest

from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.execution_launch import (
    LaunchExecution,
    LaunchExecutionInput,
)
from app.domains.experiments.domain import ExecutionStatus, Hypothesis
from app.infra.celery_dispatch import BrokerUnavailableError
from tests.launch_collaborators import FakeLaunchStore


class _RecordingPublication:
    """Stands in for the broker, capturing the status the worker would read."""

    def __init__(self, store: FakeLaunchStore, *, unavailable: bool = False) -> None:
        self._store = store
        self._unavailable = unavailable
        self.execution_ids: list[str] = []

    def __call__(self, execution_id: str) -> None:
        self.execution_ids.append(execution_id)
        self._store.events.append("publish")
        if self._unavailable:
            raise BrokerUnavailableError("broker down")


def _execution(status: ExecutionStatus, hypothesis: Hypothesis = Hypothesis.H1) -> Any:
    return SimpleNamespace(id=uuid.uuid4(), status=status, hypothesis=hypothesis.value)


async def _start(
    store: FakeLaunchStore,
    hypothesis: Hypothesis,
    publish: _RecordingPublication | None = None,
) -> Any:
    launch = LaunchExecution(
        store,  # type: ignore[arg-type]
        publish=publish or _RecordingPublication(store),
    )
    return await launch(
        LaunchExecutionInput(
            experiment_id="EXP-test",
            hypothesis=hypothesis,
            runtime_snapshot=None,
        )
    )


@pytest.mark.asyncio
async def test_rejects_second_generation_while_one_is_in_flight() -> None:
    store = FakeLaunchStore([_execution(ExecutionStatus.RUNNING)])
    with pytest.raises(ExperimentApplicationError) as exc:
        await _start(store, Hypothesis.H1)
    assert exc.value.status_code == 409
    assert exc.value.detail == "generation_already_in_progress"
    assert store.events == []


@pytest.mark.asyncio
async def test_rejects_h1_regeneration_after_success() -> None:
    store = FakeLaunchStore([_execution(ExecutionStatus.SUCCEEDED)])
    with pytest.raises(ExperimentApplicationError) as exc:
        await _start(store, Hypothesis.H1)
    assert exc.value.status_code == 409
    assert exc.value.detail == "h1_conditions_frozen"
    assert store.events == []


@pytest.mark.asyncio
async def test_queued_in_flight_also_blocks() -> None:
    store = FakeLaunchStore([_execution(ExecutionStatus.QUEUED)])
    with pytest.raises(ExperimentApplicationError) as exc:
        await _start(store, Hypothesis.H1)
    assert exc.value.detail == "generation_already_in_progress"


@pytest.mark.asyncio
async def test_failed_h1_does_not_freeze() -> None:
    """A *failed* H1 run must not freeze — retry has to get past the guard."""
    store = FakeLaunchStore([_execution(ExecutionStatus.FAILED)])

    execution = await _start(store, Hypothesis.H1)

    assert execution.status == ExecutionStatus.QUEUED


@pytest.mark.asyncio
async def test_queued_is_committed_once_before_publication() -> None:
    """The worker must read a committed QUEUED row.

    Publishing first lets a fast worker's terminal SUCCEEDED/FAILED be overwritten by
    this request's own commit, stranding the run at QUEUED forever.
    """
    store = FakeLaunchStore()
    publish = _RecordingPublication(store)

    result = await _start(store, Hypothesis.H1, publish)

    assert store.events == ["stage", "commit", "publish"]
    assert publish.execution_ids == [result.execution_id]
    assert result.status == ExecutionStatus.QUEUED


@pytest.mark.asyncio
async def test_broker_outage_records_a_failed_launch_and_reraises() -> None:
    store = FakeLaunchStore()
    publish = _RecordingPublication(store, unavailable=True)

    with pytest.raises(BrokerUnavailableError):
        await _start(store, Hypothesis.H1, publish)

    assert store.events == ["stage", "commit", "publish", "commit"]
    execution = store.staged[0]
    assert execution.status is ExecutionStatus.FAILED
    assert execution.error_category == "dispatch"


@pytest.mark.asyncio
async def test_attempt_conflict_rolls_back_and_commits_nothing() -> None:
    store = FakeLaunchStore(conflict=True)

    with pytest.raises(ExperimentApplicationError) as exc:
        await _start(store, Hypothesis.H2)

    assert exc.value.status_code == 409
    assert exc.value.detail == "generation_already_in_progress"
    assert store.events == ["stage", "rollback"]
