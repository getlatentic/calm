"""Whether launches are still being dispatched.

Three fields, because "nothing is being dispatched" has two causes an operator must tell
apart: the timer stopped, or the relay is running and failing. A stale ``last_success_at``
with no error means the former; a fresh one beside a rising pending age means the latter.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime
from typing import Protocol


class LaunchRelayHeartbeat(Protocol):
    """The stamps each completed relay pass writes."""

    async def last_success_at(self) -> datetime | None: ...

    async def last_error_at(self) -> datetime | None: ...


class PendingLaunchEvents(Protocol):
    """The oldest launch intent still waiting to be published."""

    async def oldest_pending_created_at(self) -> datetime | None: ...


@dataclass(frozen=True)
class LaunchRelayHealth:
    """What /ops/health reports about dispatch."""

    last_success_at: datetime | None
    last_error_at: datetime | None
    oldest_pending_age_seconds: float | None


async def read_launch_relay_health(
    heartbeat: LaunchRelayHeartbeat,
    pending: PendingLaunchEvents,
    *,
    now: datetime,
) -> LaunchRelayHealth:
    """Read the three signals together, so they describe the same moment."""
    oldest = await pending.oldest_pending_created_at()
    return LaunchRelayHealth(
        last_success_at=await heartbeat.last_success_at(),
        last_error_at=await heartbeat.last_error_at(),
        oldest_pending_age_seconds=None if oldest is None else _age(oldest, now),
    )


def _age(created_at: datetime, now: datetime) -> float:
    """MySQL's DATETIME carries no offset, so a stored value reads back naive. Both are UTC."""
    from datetime import timezone

    if created_at.tzinfo is None:
        created_at = created_at.replace(tzinfo=timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    return max((now - created_at).total_seconds(), 0.0)
