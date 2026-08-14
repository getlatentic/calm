"""The states a launch event moves through, and the rule that bounds its retries."""

from __future__ import annotations

from enum import Enum

# A poison event — one whose publication fails every time — stops here rather than
# looping forever. Its last_error is what an operator reads.
MAX_DELIVERY_ATTEMPTS = 5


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
