"""The guest link: anyone may try the teacher's chat without signing up, within daily limits.

A guest is an ordinary teacher with a workspace and class of their own, so everything a teacher
may do is checked as it is for anyone. What is different is counted: how many guests one address
opens, and how much model work each guest, and all guests together, ask for in a day. A guest's
one session is kept by the browser that opened it and lasts while it is used; after
``idle_days`` without use it ends, and the work can no longer be reached.
"""

from __future__ import annotations

import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG, GuestTeacherConfig
from app.domains.school.application.class_setup_ports import ClassSetupStore
from app.domains.users.application.new_teacher import NewTeacher, add_teacher, welcome_teacher
from app.domains.users.application.session_tokens import hash_token
from app.domains.users.application.sign_in_accounts import SignInAccounts
from app.shared.guests import GUEST_PREFIX

#: The limits a request counts against, each checked and counted under its own lock.
OPENING = "guests"
ASKING = "asks"
_HOUR = timedelta(hours=1)
_DAY = timedelta(days=1)


class GuestLimitError(Exception):
    """A limit on guests was reached; ``detail`` says which, for the visitor."""

    def __init__(self, detail: str) -> None:
        super().__init__(detail)
        self.detail = detail


class GuestStore(Protocol):
    async def guests_since(self, since: datetime, *, address_hash: str | None = None) -> int: ...

    def add_guest(self, *, user_id: uuid.UUID, address_hash: str, now: datetime) -> None: ...

    async def session_ends_at(self, user_id: uuid.UUID) -> datetime | None: ...

    async def lock_limit(self, name: str) -> None:
        """Hold the limit's lock until this transaction ends."""

    async def lock_guest(self, user_id: uuid.UUID) -> bool: ...

    async def asks_since(self, since: datetime, *, user_id: uuid.UUID | None = None) -> int: ...

    def add_ask(self, *, user_id: uuid.UUID, now: datetime) -> uuid.UUID: ...

    async def remove_ask(self, ask_id: uuid.UUID) -> None: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


@dataclass(frozen=True)
class GuestSession:
    user_id: uuid.UUID
    #: Shown once: the browser keeps it, the server keeps only its hash.
    session_token: str


def _new_guest() -> NewTeacher:
    name = secrets.token_hex(8)
    return NewTeacher(
        auth_id=f"{GUEST_PREFIX}{name}",
        # .invalid never resolves (RFC 2606), so no mail can reach or leave it.
        email=f"guest-{name}@guest.invalid",
        name="Guest teacher",
        full_name="Guest teacher",
    )


async def _check_room(store: GuestStore, address_hash: str, now: datetime) -> None:
    config = CONFIG.guest_teachers
    if await store.guests_since(now - _HOUR, address_hash=address_hash) >= (
        config.per_address_per_hour
    ):
        raise GuestLimitError("Too many guest classes from here. Try again in an hour.")
    if await store.guests_since(now - _DAY) >= config.per_day:
        raise GuestLimitError("Guest classes are full for today. Try again tomorrow.")


async def open_guest_session(
    db: AsyncSession,
    guests: GuestStore,
    accounts: SignInAccounts,
    classes: ClassSetupStore,
    *,
    address: str,
    now: datetime,
) -> GuestSession:
    """A new guest teacher with their own class, signed in until ``idle_days`` without use.

    The limits are checked and the guest is written in one transaction under the opening lock,
    so requests at once are counted one after another.
    """
    address_hash = hash_token(address)
    teacher = _new_guest()
    await guests.lock_limit(OPENING)
    try:
        await _check_room(guests, address_hash, now)
        account, school_id = await add_teacher(db, accounts, teacher)
        guests.add_guest(user_id=account.user_id, address_hash=address_hash, now=now)
        token = secrets.token_urlsafe(32)
        accounts.stage_session(
            user_id=account.user_id,
            token_hash=hash_token(token),
            now=now,
            expires_at=now + guest_idle(),
        )
        await guests.commit()
    except Exception:
        await guests.rollback()
        raise
    await welcome_teacher(classes, account, school_id, teacher)
    return GuestSession(user_id=account.user_id, session_token=token)


def guest_idle() -> timedelta:
    """How long a guest's session lasts without use."""
    return timedelta(days=CONFIG.guest_teachers.idle_days)


async def guest_ends_at(guests: GuestStore, user_id: uuid.UUID) -> datetime | None:
    """When the guest's class ends if it is not used again: each use moves it on."""
    return await guests.session_ends_at(user_id)


async def count_guest_ask(guests: GuestStore, *, user_id: uuid.UUID, now: datetime) -> uuid.UUID:
    """Count one piece of model work for the guest, or refuse it past the day's allowance.

    The guest's row is locked first, then the lock on all guests' asks, so requests at once
    cannot both take the last ask, the guest's or the day's.
    """
    config = CONFIG.guest_teachers
    if not await guests.lock_guest(user_id):
        await guests.rollback()
        raise GuestLimitError("This guest class has ended. Open a new one from the guest link.")
    await guests.lock_limit(ASKING)
    refusal = await _refusal(guests, user_id, now, config)
    if refusal is not None:
        # Ends the transaction, so the locks are not held while the refusal is sent.
        await guests.rollback()
        raise GuestLimitError(refusal)
    ask = guests.add_ask(user_id=user_id, now=now)
    await guests.commit()
    return ask


async def give_back_ask(guests: GuestStore, ask_id: uuid.UUID) -> None:
    """Give back an ask whose request failed, so only work that was accepted is counted.

    The request's own changes are rolled back first: it failed, so none of them are kept.
    """
    await guests.rollback()
    await guests.remove_ask(ask_id)
    await guests.commit()


async def _refusal(
    guests: GuestStore, user_id: uuid.UUID, now: datetime, config: GuestTeacherConfig
) -> str | None:
    if await guests.asks_since(now - _DAY, user_id=user_id) >= config.asks_per_day:
        return (
            f"You have used today's {config.asks_per_day} asks. Sign in with Google to keep going."
        )
    if await guests.asks_since(now - _DAY) >= config.asks_per_day_total:
        return "Guests have used today's asks. Sign in with Google to keep going."
    return None
