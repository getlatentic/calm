"""Two relays must never publish the same intent.

The claim is ``FOR UPDATE SKIP LOCKED``, so a second relay running while the first holds
its batch takes different rows rather than blocking on them. These run against the real
database because that behaviour is the lock manager's, not SQLAlchemy's.
"""

from __future__ import annotations

import uuid

import pytest
from sqlalchemy import text

from app.domains.experiments.application.launch_relay import (
    RelayLaunchEvents,
    RelayLaunchEventsInput,
)
from app.domains.experiments.domain import ExecutionStatus, Hypothesis
from app.domains.experiments.domain.launch_events import (
    MAX_DELIVERY_ATTEMPTS,
    DeliveryState,
)
from app.domains.experiments.infrastructure.models import (
    Experiment,
    ExperimentExecution,
    ExperimentLaunchEvent,
)
from app.domains.experiments.infrastructure.sqlalchemy_launch_relay_store import (
    SqlAlchemyLaunchRelayStore,
)
from app.shared.time import utc_now

pytestmark = pytest.mark.asyncio


class _Broker:
    def __init__(self, *, fails: bool = False) -> None:
        self.fails = fails
        self.published: list[tuple[str, dict]] = []

    def __call__(self, event_type: str, payload: dict) -> None:
        if self.fails:
            raise RuntimeError("broker refused the message")
        self.published.append((event_type, payload))


async def _seed_pending(session, count: int) -> list[str]:
    experiment_db_id = uuid.uuid4()
    await session.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    session.add(
        Experiment(
            id=experiment_db_id,
            experiment_id=f"EXP-{uuid.uuid4().hex[:8]}",
            experiment_code=f"RELAY-{uuid.uuid4().hex[:8]}",
            investigation_db_id=uuid.uuid4(),
            teacher_workspace_id=uuid.uuid4(),
        )
    )
    ids: list[str] = []
    for index in range(count):
        execution_db_id = uuid.uuid4()
        session.add(
            ExperimentExecution(
                id=execution_db_id,
                execution_id=f"EXE-{uuid.uuid4().hex[:8]}",
                experiment_db_id=experiment_db_id,
                hypothesis=Hypothesis.H1.value,
                attempt_number=index + 1,
                status=ExecutionStatus.QUEUED,
                created_at=utc_now(),
                updated_at=utc_now(),
            )
        )
        launch_event_id = f"ELE-{uuid.uuid4().hex[:12]}"
        session.add(
            ExperimentLaunchEvent(
                id=uuid.uuid4(),
                launch_event_id=launch_event_id,
                execution_db_id=execution_db_id,
                pending_execution_db_id=execution_db_id,
                dispatch_kind="experiments.run_conditioned_execution",
                event_type="experiments.run_conditioned_execution",
                payload={"execution_id": f"EXE-{index}"},
                delivery_state=DeliveryState.PENDING,
                attempt_count=0,
                created_at=utc_now(),
            )
        )
        ids.append(launch_event_id)
    await session.commit()
    return ids


async def _state(session, launch_event_id: str) -> ExperimentLaunchEvent:
    from sqlalchemy import select

    statement = select(ExperimentLaunchEvent).where(
        ExperimentLaunchEvent.launch_event_id == launch_event_id
    )
    return (await session.execute(statement)).scalar_one()


async def test_delivery_is_recorded_only_after_the_broker_accepts(session_factory) -> None:
    async with session_factory() as session:
        ids = await _seed_pending(session, 1)

    async with session_factory() as session:
        broker = _Broker()
        relay = RelayLaunchEvents(SqlAlchemyLaunchRelayStore(session), broker)
        result = await relay(RelayLaunchEventsInput(batch_size=10))

        assert result.claimed == 1
        assert result.delivered == 1
        assert broker.published[0][0] == "experiments.run_conditioned_execution"

    async with session_factory() as session:
        row = await _state(session, ids[0])
        assert row.delivery_state == DeliveryState.DELIVERED
        assert row.delivered_at is not None
        # The undelivered slot is released, so this execution could be dispatched again.
        assert row.pending_execution_db_id is None


async def test_a_second_relay_skips_the_batch_the_first_holds(session_factory) -> None:
    """SKIP LOCKED, not FOR UPDATE: the second relay takes other rows, it does not block."""
    async with session_factory() as session:
        await _seed_pending(session, 4)

    async with session_factory() as first, session_factory() as second:
        held = await SqlAlchemyLaunchRelayStore(first).claim_pending(limit=2)
        # `first` has not committed: its two rows are locked and marked CLAIMED in-flight.
        other = await SqlAlchemyLaunchRelayStore(second).claim_pending(limit=4)

        held_ids = {event.launch_event_id for event in held}
        other_ids = {event.launch_event_id for event in other}
        assert len(held_ids) == 2
        assert held_ids.isdisjoint(other_ids)

        await first.rollback()
        await second.rollback()


async def test_a_failed_publication_is_released_for_another_attempt(session_factory) -> None:
    async with session_factory() as session:
        ids = await _seed_pending(session, 1)

    async with session_factory() as session:
        relay = RelayLaunchEvents(SqlAlchemyLaunchRelayStore(session), _Broker(fails=True))
        result = await relay(RelayLaunchEventsInput(batch_size=10))
        assert result.retried == 1
        assert result.delivered == 0

    async with session_factory() as session:
        row = await _state(session, ids[0])
        assert row.delivery_state == DeliveryState.PENDING
        assert row.attempt_count == 1
        assert "broker refused the message" in row.last_error
        # Still holding its slot: this launch has not been dispatched.
        assert row.pending_execution_db_id is not None


async def test_a_poison_event_stops_at_the_attempt_bound(session_factory) -> None:
    async with session_factory() as session:
        ids = await _seed_pending(session, 1)

    for _ in range(MAX_DELIVERY_ATTEMPTS):
        async with session_factory() as session:
            relay = RelayLaunchEvents(SqlAlchemyLaunchRelayStore(session), _Broker(fails=True))
            await relay(RelayLaunchEventsInput(batch_size=10))

    async with session_factory() as session:
        row = await _state(session, ids[0])
        assert row.delivery_state == DeliveryState.FAILED
        assert row.attempt_count == MAX_DELIVERY_ATTEMPTS
        assert row.last_error is not None

    async with session_factory() as session:
        relay = RelayLaunchEvents(SqlAlchemyLaunchRelayStore(session), _Broker())
        assert (await relay(RelayLaunchEventsInput(batch_size=10))).claimed == 0


async def test_a_crash_between_commit_and_publish_is_recovered(session_factory) -> None:
    """The relay died holding a claim: reconciliation returns it and the next pass sends it."""
    from datetime import timedelta

    from app.domains.experiments.application.launch_relay import ReconcileLaunchEvents
    from app.domains.experiments.domain.launch_events import CLAIM_LEASE_SECONDS

    async with session_factory() as session:
        ids = await _seed_pending(session, 1)

    # A relay claims, then the process dies before publishing.
    async with session_factory() as session:
        await SqlAlchemyLaunchRelayStore(session).claim_pending(limit=1)
        await session.commit()

    async with session_factory() as session:
        row = await _state(session, ids[0])
        assert row.delivery_state == DeliveryState.CLAIMED
        # Age the claim past its lease, as wall-clock would.
        row.claimed_at = row.claimed_at - timedelta(seconds=CLAIM_LEASE_SECONDS + 1)
        await session.commit()

    async with session_factory() as session:
        store = SqlAlchemyLaunchRelayStore(session)
        broker = _Broker()
        reconcile = ReconcileLaunchEvents(store, RelayLaunchEvents(store, broker))
        result = await reconcile(RelayLaunchEventsInput(batch_size=10))

        assert result.released == 1
        assert result.relayed.delivered == 1
        assert broker.published

    async with session_factory() as session:
        assert (await _state(session, ids[0])).delivery_state == DeliveryState.DELIVERED


async def test_a_live_claim_is_not_stolen_mid_flight(session_factory) -> None:
    """A fresh claim is inside its lease, so reconciliation leaves it alone."""
    from app.domains.experiments.application.launch_relay import ReconcileLaunchEvents

    async with session_factory() as session:
        ids = await _seed_pending(session, 1)

    async with session_factory() as session:
        await SqlAlchemyLaunchRelayStore(session).claim_pending(limit=1)
        await session.commit()

    async with session_factory() as session:
        store = SqlAlchemyLaunchRelayStore(session)
        reconcile = ReconcileLaunchEvents(store, RelayLaunchEvents(store, _Broker()))
        result = await reconcile(RelayLaunchEventsInput(batch_size=10))
        assert result.released == 0
        assert result.relayed.claimed == 0

    async with session_factory() as session:
        assert (await _state(session, ids[0])).delivery_state == DeliveryState.CLAIMED


async def test_the_broker_recovering_drains_what_it_refused(session_factory) -> None:
    async with session_factory() as session:
        ids = await _seed_pending(session, 3)

    async with session_factory() as session:
        relay = RelayLaunchEvents(SqlAlchemyLaunchRelayStore(session), _Broker(fails=True))
        assert (await relay(RelayLaunchEventsInput(batch_size=10))).retried == 3

    async with session_factory() as session:
        broker = _Broker()
        relay = RelayLaunchEvents(SqlAlchemyLaunchRelayStore(session), broker)
        assert (await relay(RelayLaunchEventsInput(batch_size=10))).delivered == 3
        assert len(broker.published) == 3

    async with session_factory() as session:
        for launch_event_id in ids:
            row = await _state(session, launch_event_id)
            assert row.delivery_state == DeliveryState.DELIVERED
            assert row.last_error is None
