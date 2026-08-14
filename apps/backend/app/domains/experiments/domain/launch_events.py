"""The states a launch event moves through, and the rule that bounds its retries."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum

# A poison event — one whose publication fails every time — stops here rather than
# looping forever. Its last_error is what an operator reads.
MAX_DELIVERY_ATTEMPTS = 5

# How long a relay may hold a claim before another may assume it died. Longer than any
# publish should take, so a live relay is never overtaken mid-flight.
CLAIM_LEASE_SECONDS = 300


class DeliveryState(str, Enum):
    """PENDING until claimed, CLAIMED while a relay owns it, FAILED past the bound."""

    PENDING = "PENDING"
    CLAIMED = "CLAIMED"
    DELIVERED = "DELIVERED"
    FAILED = "FAILED"


def state_after_failed_publication(attempt_count: int) -> DeliveryState:
    """Release the event for another attempt, or stop it at the bound.

    ``attempt_count`` is the number of attempts already made, including the one that
    just failed.
    """
    if attempt_count >= MAX_DELIVERY_ATTEMPTS:
        return DeliveryState.FAILED
    return DeliveryState.PENDING


def claim_expired(claimed_at: datetime | None, now: datetime) -> bool:
    """A claim with no timestamp, or one older than the lease, is abandoned.

    MySQL's DATETIME carries no offset, so a stored timestamp reads back naive while the
    clock is aware. Both are UTC, so the naive one is read as UTC rather than rejected.
    """
    if claimed_at is None:
        return True
    if claimed_at.tzinfo is None:
        claimed_at = claimed_at.replace(tzinfo=timezone.utc)
    if now.tzinfo is None:
        now = now.replace(tzinfo=timezone.utc)
    return (now - claimed_at).total_seconds() >= CLAIM_LEASE_SECONDS
