"""Publish the launch intents that a committed execution left behind.

Launch commits a QUEUED execution and a PENDING event in one transaction and publishes
nothing. This is what turns those events into Celery messages, and it is the only place
broker I/O happens on the launch path.

The claim and the publication are deliberately separate transactions. A relay that held its
row lock across the broker call would block every other relay for the duration of a network
round trip, and would still lose the lock's protection the moment the process died. Claiming
marks the row and commits; publication happens with no lock held; delivery is recorded after
the broker has accepted the message, never before.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass
from typing import Protocol

from app.domains.experiments.domain.launch_events import (
    DeliveryState,
    state_after_failed_publication,
)
from app.shared.json_types import JsonObject


@dataclass(frozen=True)
class ClaimedLaunchEvent:
    """One event this relay owns, as everything above persistence sees it."""

    launch_event_id: str
    event_type: str
    payload: JsonObject
    attempt_count: int


class LaunchRelayStore(Protocol):
    """One transaction over the launch outbox."""

    async def claim_pending(self, *, limit: int) -> list[ClaimedLaunchEvent]: ...

    async def release_abandoned_claims(self) -> int: ...

    async def record_delivered(self, *, launch_event_id: str) -> None: ...

    async def record_failed_attempt(
        self, *, launch_event_id: str, error: str, next_state: DeliveryState
    ) -> None: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


Publication = Callable[[str, JsonObject], None]


@dataclass(frozen=True)
class RelayLaunchEventsInput:
    """How many intents to attempt in one pass."""

    batch_size: int


@dataclass(frozen=True)
class RelayLaunchEventsOutput:
    """What one pass did, so a caller can log or loop on it."""

    claimed: int
    delivered: int
    retried: int
    exhausted: int


class RelayLaunchEvents:
    """Publish one batch of pending launch intents."""

    def __init__(self, store: LaunchRelayStore, publish: Publication) -> None:
        self._store = store
        self._publish = publish

    async def __call__(self, request: RelayLaunchEventsInput) -> RelayLaunchEventsOutput:
        claimed = await self._store.claim_pending(limit=request.batch_size)
        # Committing the claim releases the row locks before any broker call, so a slow
        # publication never blocks another relay and a crash leaves the row claimed
        # rather than locked forever.
        await self._store.commit()

        delivered = retried = exhausted = 0
        for event in claimed:
            outcome = await self._attempt(event)
            delivered += outcome is DeliveryState.DELIVERED
            retried += outcome is DeliveryState.PENDING
            exhausted += outcome is DeliveryState.FAILED

        return RelayLaunchEventsOutput(
            claimed=len(claimed),
            delivered=delivered,
            retried=retried,
            exhausted=exhausted,
        )

    async def _attempt(self, event: ClaimedLaunchEvent) -> DeliveryState:
        """Publish one event and record what the broker did with it."""
        try:
            self._publish(event.event_type, event.payload)
        except Exception as error:  # noqa: BLE001 - any publication failure is retryable
            # claim_pending already counted this attempt; adding one here would
            # retire a poison event an attempt early.
            next_state = state_after_failed_publication(event.attempt_count)
            await self._store.record_failed_attempt(
                launch_event_id=event.launch_event_id,
                error=f"{type(error).__name__}: {error}",
                next_state=next_state,
            )
            await self._store.commit()
            return next_state

        # Only now: the broker has the message.
        await self._store.record_delivered(launch_event_id=event.launch_event_id)
        await self._store.commit()
        return DeliveryState.DELIVERED


@dataclass(frozen=True)
class ReconcileLaunchEventsOutput:
    """What one reconciliation pass recovered and then relayed."""

    released: int
    relayed: RelayLaunchEventsOutput


class ReconcileLaunchEvents:
    """Recover abandoned claims, then relay whatever is now pending.

    This is what makes a crash between commit and publish survivable: the execution is
    QUEUED with a durable intent, and the intent is either still PENDING or was left
    CLAIMED by the process that died. Replaying is safe because the worker's execution
    claim refuses a first delivery that finds RUNNING.
    """

    def __init__(self, store: LaunchRelayStore, relay: RelayLaunchEvents) -> None:
        self._store = store
        self._relay = relay

    async def __call__(self, request: RelayLaunchEventsInput) -> ReconcileLaunchEventsOutput:
        released = await self._store.release_abandoned_claims()
        await self._store.commit()
        return ReconcileLaunchEventsOutput(released=released, relayed=await self._relay(request))
