"""The launch outbox admits one undelivered event per execution and dispatch kind.

MySQL has no partial unique index, so the rule is carried by ``pending_execution_db_id``
being NULLed on delivery: repeated NULLs are allowed in a unique index, a repeated execution
id is not. These run against the real database because that is where the constraint lives.
"""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import text
from sqlalchemy.exc import IntegrityError

from app.domains.experiments.domain import ExecutionStatus, Hypothesis
from app.domains.experiments.infrastructure.models import (
    Experiment,
    ExperimentExecution,
    ExperimentLaunchEvent,
)
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.shared.time import utc_now

pytestmark = pytest.mark.asyncio


def _event(
    execution_db_id: uuid.UUID, *, pending: bool, kind: str = "run_conditioned"
) -> ExperimentLaunchEvent:
    return ExperimentLaunchEvent(
        id=uuid.uuid4(),
        launch_event_id=f"LEV-{uuid.uuid4().hex[:12]}",
        execution_db_id=execution_db_id,
        pending_execution_db_id=execution_db_id if pending else None,
        dispatch_kind=kind,
        event_type="experiments.run_conditioned_execution",
        payload={"execution_id": "EXE-1"},
        delivery_state="PENDING" if pending else "DELIVERED",
        attempt_count=0,
        last_error=None,
        created_at=utc_now(),
        delivered_at=None if pending else utc_now(),
    )


async def _seed_execution(session) -> uuid.UUID:
    experiment_db_id = uuid.uuid4()
    execution_db_id = uuid.uuid4()
    await session.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    session.add(
        Experiment(
            id=experiment_db_id,
            experiment_id=f"EXP-{uuid.uuid4().hex[:8]}",
            experiment_code=f"OUTBOX-{uuid.uuid4().hex[:8]}",
            investigation_db_id=uuid.uuid4(),
            teacher_workspace_id=uuid.uuid4(),
        )
    )
    session.add(
        ExperimentExecution(
            id=execution_db_id,
            execution_id=f"EXE-{uuid.uuid4().hex[:8]}",
            experiment_db_id=experiment_db_id,
            hypothesis=Hypothesis.H1.value,
            attempt_number=1,
            status=ExecutionStatus.QUEUED,
            created_at=utc_now(),
            updated_at=utc_now(),
        )
    )
    await session.commit()
    return execution_db_id


async def test_staging_writes_nothing_until_the_caller_commits(session_factory, count_rows) -> None:
    async with session_factory() as session:
        execution_db_id = await _seed_execution(session)
        await ExperimentRepository(session).stage_launch_event(
            _event(execution_db_id, pending=True)
        )
        await session.rollback()

    assert await count_rows(ExperimentLaunchEvent, execution_db_id=execution_db_id) == 0


async def test_one_undelivered_event_per_execution_and_dispatch_kind(session_factory) -> None:
    async with session_factory() as session:
        execution_db_id = await _seed_execution(session)
        repository = ExperimentRepository(session)
        await repository.stage_launch_event(_event(execution_db_id, pending=True))
        await session.commit()

        with pytest.raises(IntegrityError):
            await repository.stage_launch_event(_event(execution_db_id, pending=True))
            await session.commit()
        await session.rollback()


async def test_a_second_kind_is_allowed_for_the_same_execution(session_factory, count_rows) -> None:
    async with session_factory() as session:
        execution_db_id = await _seed_execution(session)
        repository = ExperimentRepository(session)
        await repository.stage_launch_event(_event(execution_db_id, pending=True))
        await repository.stage_launch_event(
            _event(execution_db_id, pending=True, kind="retry_condition")
        )
        await session.commit()

    assert await count_rows(ExperimentLaunchEvent, execution_db_id=execution_db_id) == 2


async def test_delivered_events_do_not_block_a_later_launch(session_factory, count_rows) -> None:
    """Delivery NULLs the pending id, so the same execution may be dispatched again."""
    async with session_factory() as session:
        execution_db_id = await _seed_execution(session)
        repository = ExperimentRepository(session)
        await repository.stage_launch_event(_event(execution_db_id, pending=False))
        await repository.stage_launch_event(_event(execution_db_id, pending=False))
        await repository.stage_launch_event(_event(execution_db_id, pending=True))
        await session.commit()

    assert await count_rows(ExperimentLaunchEvent, execution_db_id=execution_db_id) == 3


async def test_execution_and_intent_are_all_or_nothing(session_factory, count_rows) -> None:
    """A failure before commit leaves neither the execution row nor its intent."""
    experiment_db_id = uuid.uuid4()
    execution_db_id = uuid.uuid4()
    async with session_factory() as session:
        await session.execute(text("SET FOREIGN_KEY_CHECKS=0"))
        session.add(
            Experiment(
                id=experiment_db_id,
                experiment_id=f"EXP-{uuid.uuid4().hex[:8]}",
                experiment_code=f"ATOMIC-{uuid.uuid4().hex[:8]}",
                investigation_db_id=uuid.uuid4(),
                teacher_workspace_id=uuid.uuid4(),
            )
        )
        await session.commit()

    async with session_factory() as session:
        repository = ExperimentRepository(session)
        await repository.stage_execution(
            ExperimentExecution(
                id=execution_db_id,
                execution_id=f"EXE-{uuid.uuid4().hex[:8]}",
                experiment_db_id=experiment_db_id,
                hypothesis=Hypothesis.H1.value,
                attempt_number=1,
                status=ExecutionStatus.QUEUED,
                created_at=utc_now(),
                updated_at=utc_now(),
            )
        )
        await repository.stage_launch_event(_event(execution_db_id, pending=True))
        # Whatever fails between staging and commit — a crash, a rollback — takes both.
        await session.rollback()

    assert await count_rows(ExperimentExecution, id=execution_db_id) == 0
    assert await count_rows(ExperimentLaunchEvent, execution_db_id=execution_db_id) == 0
