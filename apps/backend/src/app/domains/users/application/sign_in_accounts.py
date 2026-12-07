"""Who signs in with Google, and the accounts and sessions sign-in keeps."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

ROLE_TEACHER = "teacher"
ROLE_ADMIN = "admin"


GOOGLE_PREFIX = "google|"


def is_bound_to_a_google_account(auth_id: str) -> bool:
    """Whether the account belongs to one Google account, by that account's ``sub``.

    A ``sub`` is a decimal string and never passes to another person. An email can: an address
    is reassigned, or created by a workspace admin. So an account bound to a ``sub`` is found by
    that ``sub`` alone. Accounts from before Google sign-in used the issuer's own ids, which are
    not decimal.
    """
    return auth_id.startswith(GOOGLE_PREFIX) and auth_id[len(GOOGLE_PREFIX) :].isdecimal()


def may_take_over_by_email(auth_id: str) -> bool:
    """Whether a Google sign-in may claim this account by its email alone.

    Only an account waiting for its first Google sign-in (``email|``) or one from Firebase,
    whose ``google|`` id is not a ``sub``, may be. A code or student-ID account keeps its own
    sign-in, and an email an admin typed for it proves nothing about who owns the address.
    """
    return auth_id.startswith(("email|", GOOGLE_PREFIX)) and not is_bound_to_a_google_account(
        auth_id
    )


class EmailInUseError(Exception):
    """The email belongs to an account of another Google account."""


@dataclass(frozen=True)
class GoogleIdentity:
    #: The issuer's ``sub``: the Google account, which keeps it when its email changes.
    uid: str
    email: str
    name: str | None


@dataclass(frozen=True)
class Account:
    user_id: uuid.UUID
    role: str
    auth_id: str


class SignInAccounts(Protocol):
    """Accounts found by Google account or email, and the sessions opened for them."""

    async def find(self, *, auth_id: str, email: str) -> Account | None: ...

    async def add_teacher(self, *, auth_id: str, email: str, full_name: str | None) -> Account: ...

    async def relink(self, user_id: uuid.UUID, auth_id: str) -> None: ...

    async def end_expired_sessions(self, user_id: uuid.UUID, now: datetime) -> None: ...

    def stage_session(
        self, *, user_id: uuid.UUID, token_hash: str, now: datetime, expires_at: datetime
    ) -> None: ...

    async def end_session(self, token_hash: str) -> None: ...

    async def stage_handoff(
        self, *, user_id: uuid.UUID, code_hash: str, now: datetime, expires_at: datetime
    ) -> None: ...

    async def take_handoff(self, code_hash: str, now: datetime) -> Account | None: ...
