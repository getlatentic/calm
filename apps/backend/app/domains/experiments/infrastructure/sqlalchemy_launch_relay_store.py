"""SQLAlchemy-backed unit of work for the launch-event relay.

The claim is ``FOR UPDATE SKIP LOCKED``: a second relay takes a different batch instead of
blocking on this one's rows, which is what lets more than one relay run at all. MySQL 8+ and
PostgreSQL both support it.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application.launch_relay import ClaimedLaunchEvent
from app.domains.experiments.domain.launch_events import DeliveryState, claim_expired
from app.domains.experiments.infrastructure.models import ExperimentLaunchEvent
from app.shared.time import utc_now


class SqlAlchemyLaunchRelayStore:
    """One session over the launch outbox."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session

    async def claim_pending(self, *, limit: int) -> list[ClaimedLaunchEvent]:
        """Take up to ``limit`` pending events, skipping any another relay already holds."""
        statement = (
            select(ExperimentLaunchEvent)
            .where(ExperimentLaunchEvent.delivery_state == DeliveryState.PENDING)
            .order_by(ExperimentLaunchEvent.created_at)
            .limit(limit)
            .with_for_update(skip_locked=True)
        )
        rows = list((await self._session.execute(statement)).scalars())
        claimed: list[ClaimedLaunchEvent] = []
        for row in rows:
            row.delivery_state = DeliveryState.CLAIMED
            row.claimed_at = utc_now()
            row.attempt_count += 1
            claimed.append(
                ClaimedLaunchEvent(
                    launch_event_id=row.launch_event_id,
                    event_type=row.event_type,
                    payload=row.payload,
                    attempt_count=row.attempt_count,
                )
            )
        await self._session.flush()
        return claimed

    async def release_abandoned_claims(self) -> int:
        """Return claims older than the lease to PENDING so another relay may take them.

        A relay that died between claiming and publishing left its row CLAIMED. The lease is
        longer than any publish should take, so a live relay is never overtaken mid-flight.
        """
        statement = (
            select(ExperimentLaunchEvent)
            .where(ExperimentLaunchEvent.delivery_state == DeliveryState.CLAIMED)
            .with_for_update(skip_locked=True)
        )
        now = utc_now()
        released = 0
        for row in (await self._session.execute(statement)).scalars():
            if not claim_expired(row.claimed_at, now):
                continue
            row.delivery_state = DeliveryState.PENDING
            row.claimed_at = None
            released += 1
        await self._session.flush()
        return released

    async def record_delivered(self, *, launch_event_id: str) -> None:
        """Mark one event delivered and free its execution for a later dispatch.

        NULLing ``pending_execution_db_id`` is what releases the undelivered-uniqueness
        slot; the unique index counts non-NULL values only.
        """
        row = await self._row(launch_event_id)
        row.delivery_state = DeliveryState.DELIVERED
        row.pending_execution_db_id = None
        row.delivered_at = utc_now()
        row.claimed_at = None
        row.last_error = None

    async def record_failed_attempt(
        self, *, launch_event_id: str, error: str, next_state: DeliveryState
    ) -> None:
        """Record why publication failed, and either release the event or stop it."""
        row = await self._row(launch_event_id)
        row.delivery_state = next_state
        row.last_error = error
        if next_state is DeliveryState.FAILED:
            # A poison event holds no slot: an operator retries it deliberately.
            row.pending_execution_db_id = None

    async def commit(self) -> None:
        await self._session.commit()

    async def rollback(self) -> None:
        await self._session.rollback()

    async def _row(self, launch_event_id: str) -> ExperimentLaunchEvent:
        statement = select(ExperimentLaunchEvent).where(
            ExperimentLaunchEvent.launch_event_id == launch_event_id
        )
        row = (await self._session.execute(statement)).scalar_one()
        return row
