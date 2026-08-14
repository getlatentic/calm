"""Execution creation stages one attempt without owning its transaction."""

from __future__ import annotations

import uuid
from types import SimpleNamespace
from typing import Any, cast

import pytest
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application import execution_dispatch
from app.domains.experiments.application.create_execution import create_execution
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.domain import ExecutionStatus, Hypothesis
from app.domains.experiments.infrastructure.repository import ExperimentRepository


class _RecordingSession:
    def __init__(self) -> None:
        self.events: list[tuple[str, object] | str] = []

    def add(self, row: object) -> None:
        self.events.append(("add", row))

    async def flush(self) -> None:
        self.events.append("flush")

    async def refresh(self, row: object) -> None:
        self.events.append(("refresh", row))

    async def commit(self) -> None:
        raise AssertionError("repository must not commit")

    async def rollback(self) -> None:
        raise AssertionError("repository must not roll back")


@pytest.mark.asyncio
async def test_repository_stages_and_flushes_execution_without_transaction_control() -> None:
    session = _RecordingSession()
    repository = ExperimentRepository(cast(AsyncSession, session))
    execution = object()

    result = await repository.stage_execution(execution)  # type: ignore[arg-type]

    assert result is execution
    assert session.events == [("add", execution), "flush", ("refresh", execution)]


class _ExecutionCreationRepository:
    def __init__(self, *, conflict: bool = False) -> None:
        self.conflict = conflict
        self.staged: list[Any] = []

    async def next_attempt_number(
        self, *, experiment_db_id: uuid.UUID, hypothesis: Hypothesis
    ) -> int:
        del experiment_db_id, hypothesis
        return 3

    async def stage_execution(self, execution: Any) -> Any:
        self.staged.append(execution)
        if self.conflict:
            raise IntegrityError("INSERT", {}, RuntimeError("duplicate attempt"))
        return execution


class _Transaction:
    def __init__(self) -> None:
        self.rollbacks = 0

    async def rollback(self) -> None:
        self.rollbacks += 1


@pytest.mark.asyncio
async def test_create_execution_stages_created_attempt_without_ending_transaction() -> None:
    repository = _ExecutionCreationRepository()
    transaction = _Transaction()
    experiment_db_id = uuid.uuid4()

    execution = await create_execution(
        repository,  # type: ignore[arg-type]
        transaction,  # type: ignore[arg-type]
        experiment_db_id=experiment_db_id,
        hypothesis=Hypothesis.H1,
        runtime_snapshot={"trigger": "test"},
    )

    assert repository.staged == [execution]
    assert execution.experiment_db_id == experiment_db_id
    assert execution.attempt_number == 3
    assert execution.status is ExecutionStatus.CREATED
    assert transaction.rollbacks == 0


@pytest.mark.asyncio
async def test_attempt_conflict_rolls_back_and_preserves_application_error() -> None:
    repository = _ExecutionCreationRepository(conflict=True)
    transaction = _Transaction()

    with pytest.raises(ExperimentApplicationError) as raised:
        await create_execution(
            repository,  # type: ignore[arg-type]
            transaction,  # type: ignore[arg-type]
            experiment_db_id=uuid.uuid4(),
            hypothesis=Hypothesis.H2,
            runtime_snapshot=None,
        )

    assert raised.value.status_code == 409
    assert raised.value.detail == "generation_already_in_progress"
    assert transaction.rollbacks == 1


@pytest.mark.asyncio
async def test_dispatch_still_commits_queued_before_broker_publication(monkeypatch: Any) -> None:
    events: list[str] = []

    class _DispatchSession:
        async def commit(self) -> None:
            events.append("commit")

    def _enqueue(_task_name: str, *, args: list[str]) -> None:
        assert args == ["EXE-1"]
        events.append("publish")

    monkeypatch.setattr(execution_dispatch, "enqueue_task", _enqueue)

    await execution_dispatch.dispatch_conditioned_execution(
        _DispatchSession(),  # type: ignore[arg-type]
        SimpleNamespace(execution_id="EXE-1", status=ExecutionStatus.QUEUED),
    )

    assert events == ["commit", "publish"]
