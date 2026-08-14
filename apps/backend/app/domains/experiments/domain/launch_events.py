"""The states a launch event moves through between staging and delivery."""

from __future__ import annotations

from enum import Enum


class DeliveryState(str, Enum):
    """PENDING until the relay publishes it; FAILED only past the attempt bound."""

    PENDING = "PENDING"
    DELIVERED = "DELIVERED"
    FAILED = "FAILED"
