"""Who signs in with Google, and the accounts and sessions sign-in keeps."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

ROLE_TEACHER = "teacher"


@dataclass(frozen=True)
class GoogleIdentity:
    uid: str
    email: str
    name: str | None


@dataclass(frozen=True)
class Account:
    user_id: uuid.UUID
    role: str


class SignInAccounts(Protocol):
    """Accounts found by Google account or email, and the sessions opened for them."""

    async def find(self, *, auth_id: str, email: str) -> Account | None: ...

    async def add_teacher(self, *, auth_id: str, email: str, full_name: str | None) -> Account: ...

    async def end_expired_sessions(self, user_id: uuid.UUID, now: datetime) -> None: ...

    def stage_session(
        self, *, user_id: uuid.UUID, token_hash: str, now: datetime, expires_at: datetime
    ) -> None: ...

    async def end_session(self, token_hash: str) -> None: ...
