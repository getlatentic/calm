"""What the worker guarantees about an execution that ends badly.

The terminal write is the one write that must not be lost: a row left RUNNING
looks like work in progress, so nothing retries it and no one is told. These
drive ``conduct_conditioned_execution`` with its collaborators replaced — the
seams are module-level today (`docs/refactor-backlog.md` §1).
"""

from __future__ import annotations

import asyncio
import uuid
from types import SimpleNamespace
from typing import Any

import pytest

from app.domains.experiments.application import conditioned_execution as worker
from app.domains.experiments.domain.types import (
    ConditionCode,
    ExecutionErrorCategory,
    ExecutionStatus,
    Hypothesis,
)
from app.domains.experiments.study_pack.workflow.h1.outcomes import (
    AllConditionsGenerated,
    ConditionFailure,
    SomeConditionsFailed,
)

_EXECUTION_ID = "EXE-1"


class _Session:
    """An async-context session that records nothing but its own identity."""

    async def __aenter__(self) -> _Session:
        return self

    async def __aexit__(self, *_exc: object) -> None:
        return None


class _Worker:
    """The worker's collaborators, replaced and recorded."""

    def __init__(self) -> None:
        self.sessions: list[_Session] = []
        self.finalized: list[tuple[_Session, ExecutionStatus, str | None, str | None]] = []
        self.events: list[dict[str, Any]] = []

    def open_session(self) -> _Session:
        session = _Session()
        self.sessions.append(session)
        return session

    async def finalize(
        self,
        db: Any,
        execution_id: str,
        *,
        status: ExecutionStatus,
        error: str | None = None,
        error_category: str | None = None,
    ) -> None:
        assert execution_id == _EXECUTION_ID
        self.finalized.append((db, status, error, error_category))

    def publish(self, _experiment_id: str, event: dict[str, Any]) -> None:
        self.events.append(event)

    @property
    def terminal_events(self) -> list[dict[str, Any]]:
        return [event for event in self.events if event["type"] in {"done", "error"}]


@pytest.fixture
def worker_double(monkeypatch: pytest.MonkeyPatch) -> _Worker:
    double = _Worker()
    execution = SimpleNamespace(
        id=uuid.uuid4(),
        execution_id=_EXECUTION_ID,
        experiment_db_id=uuid.uuid4(),
        hypothesis=Hypothesis.H1.value,
    )

    async def _claim(_db: Any, _execution_id: str) -> SimpleNamespace:
        return execution

    class _Repository:
        async def get_experiment_by_db_id(self, _db: Any, _db_id: Any) -> SimpleNamespace:
            return SimpleNamespace(experiment_id="EXP-1")

    monkeypatch.setattr(worker, "AsyncSessionLocal", double.open_session)
    monkeypatch.setattr(worker, "claim_execution", _claim)
    monkeypatch.setattr(worker, "finalize_execution", double.finalize)
    monkeypatch.setattr(worker, "ExperimentRepository", _Repository)
    monkeypatch.setattr(worker, "publish_synthetic_progress", double.publish)
    return double


def _h1_returns(monkeypatch: pytest.MonkeyPatch, outcome: object) -> None:
    async def _run(**_kwargs: Any) -> object:
        return outcome

    monkeypatch.setattr(worker, "run_h1_execution", _run)


def _h1_raises(monkeypatch: pytest.MonkeyPatch, error: BaseException) -> None:
    async def _run(**_kwargs: Any) -> object:
        raise error

    monkeypatch.setattr(worker, "run_h1_execution", _run)


@pytest.mark.asyncio
async def test_a_successful_run_ends_in_exactly_one_done_event(
    monkeypatch: pytest.MonkeyPatch,
    worker_double: _Worker,
) -> None:
    _h1_returns(
        monkeypatch,
        AllConditionsGenerated(completed_conditions=(ConditionCode.C0, ConditionCode.C1)),
    )

    await worker.conduct_conditioned_execution(_EXECUTION_ID)

    assert [event["type"] for event in worker_double.terminal_events] == ["done"]
    assert worker_double.terminal_events[0]["message"] == "2 study pack(s) generated"
    assert [status for _, status, _, _ in worker_double.finalized] == [ExecutionStatus.SUCCEEDED]


@pytest.mark.asyncio
async def test_a_partial_run_reports_error_and_never_also_done(
    monkeypatch: pytest.MonkeyPatch,
    worker_double: _Worker,
) -> None:
    """A watcher gets one terminal event, so it never has to guess which one won."""
    _h1_returns(
        monkeypatch,
        SomeConditionsFailed(
            completed_conditions=(ConditionCode.C0,),
            failed_conditions=(
                ConditionFailure(condition_code=ConditionCode.C2, message="LLM timeout"),
            ),
        ),
    )

    await worker.conduct_conditioned_execution(_EXECUTION_ID)

    assert [event["type"] for event in worker_double.terminal_events] == ["error"]
    _, status, error, category = worker_double.finalized[0]
    assert status == ExecutionStatus.FAILED
    assert error == "conditions failed to generate: C2"
    assert category == ExecutionErrorCategory.GENERATION.value


@pytest.mark.asyncio
async def test_a_failed_run_is_finalized_through_a_fresh_session(
    monkeypatch: pytest.MonkeyPatch,
    worker_double: _Worker,
) -> None:
    """Whatever failed may have poisoned the session, and this write cannot be lost."""
    _h1_raises(monkeypatch, RuntimeError("the model went away"))

    await worker.conduct_conditioned_execution(_EXECUTION_ID)

    run_session, terminal_session = worker_double.sessions
    finalized_on, status, error, category = worker_double.finalized[0]
    assert finalized_on is terminal_session
    assert finalized_on is not run_session
    assert status == ExecutionStatus.FAILED
    assert error == "the model went away"
    assert category == ExecutionErrorCategory.GENERATION.value


@pytest.mark.asyncio
async def test_cancellation_is_recorded_before_it_unwinds(
    monkeypatch: pytest.MonkeyPatch,
    worker_double: _Worker,
) -> None:
    """Shutdown cancels the task; the row must not be left claimed and silent."""
    _h1_raises(monkeypatch, asyncio.CancelledError())

    with pytest.raises(asyncio.CancelledError):
        await worker.conduct_conditioned_execution(_EXECUTION_ID)

    _, status, _, category = worker_double.finalized[0]
    assert status == ExecutionStatus.FAILED
    assert category == ExecutionErrorCategory.CANCELLED.value
    assert [event["type"] for event in worker_double.terminal_events] == ["error"]
