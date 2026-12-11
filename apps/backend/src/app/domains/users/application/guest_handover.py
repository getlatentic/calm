"""A guest's work kept when they sign in with Google, by handing their account over to it.

The guest asks for a one-time claim first, from the browser that holds their session, and the
claim goes with the Google sign-in. A Google account that is new takes over the guest's own
account, so nothing they made moves. One that already exists is given the guest's workspaces,
classes and plans, and the guest's account is removed.
"""

from __future__ import annotations

import secrets
import uuid
from datetime import datetime, timedelta
from typing import Protocol

from app.config import CONFIG
from app.domains.users.application.new_teacher import NewTeacher
from app.domains.users.application.session_tokens import hash_token


class GuestHandover(Protocol):
    async def set_claim(self, guest_id: uuid.UUID, claim_hash: str, expires_at: datetime) -> bool:
        """Keep the claim on the guest; False when ``guest_id`` is not a guest."""

    async def take_claim(self, claim_hash: str, now: datetime) -> uuid.UUID | None:
        """The guest a live claim names, once: the claim is spent by reading it."""

    async def become(self, guest_id: uuid.UUID, identity: NewTeacher) -> None:
        """Turn the guest's account into this Google account's."""

    async def move_work(self, guest_id: uuid.UUID, to: uuid.UUID, name: str) -> None:
        """Give the guest's workspaces, classes and plans to another account."""

    async def remove(self, guest_id: uuid.UUID) -> None:
        """Remove the guest's account and its sessions."""


async def new_claim(handover: GuestHandover, guest_id: uuid.UUID, now: datetime) -> str | None:
    """A one-time claim on the guest's work, for the Google sign-in they start; None for others."""
    claim = secrets.token_urlsafe(32)
    expires_at = now + timedelta(minutes=CONFIG.guest_teachers.claim_minutes)
    if not await handover.set_claim(guest_id, hash_token(claim), expires_at):
        return None
    return claim


async def claimed_guest(
    handover: GuestHandover, claim: str | None, now: datetime
) -> uuid.UUID | None:
    """The guest whose work a sign-in carries; None without a claim or once it is spent."""
    if not claim:
        return None
    return await handover.take_claim(hash_token(claim), now)


async def hand_over(
    handover: GuestHandover,
    guest_id: uuid.UUID,
    identity: NewTeacher,
    existing: uuid.UUID | None,
) -> uuid.UUID:
    """The account the guest's work now belongs to: theirs made Google's, or ``existing``."""
    if existing is None:
        await handover.become(guest_id, identity)
        return guest_id
    await handover.move_work(guest_id, existing, identity.name)
    await handover.remove(guest_id)
    return existing
