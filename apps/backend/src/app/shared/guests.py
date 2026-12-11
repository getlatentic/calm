"""Guest teachers, opened from the guest link without signing up: how their accounts are named."""

from __future__ import annotations

GUEST_PREFIX = "guest|"


def is_guest(auth_id: str) -> bool:
    return auth_id.startswith(GUEST_PREFIX)
