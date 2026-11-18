"""The rows behind Google sign-in: users found by Google account or email, and sessions."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import delete, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.users.application.sign_in_accounts import ROLE_TEACHER, Account
from app.domains.users.models import SignInSession, User


async def user_for_session(db: AsyncSession, token_hash: str, now: datetime) -> User | None:
    found = await db.execute(
        select(User)
        .join(SignInSession, SignInSession.user_id == User.id)
        .where(SignInSession.token_hash == token_hash, SignInSession.expires_at > now)
    )
    return found.scalars().first()


class SqlAlchemySignInAccounts:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def find(self, *, auth_id: str, email: str) -> Account | None:
        # The Google account wins over an email match: an email can move between accounts.
        rows = await self._db.execute(
            select(User.id, User.role, User.auth_id).where(
                or_(User.auth_id == auth_id, User.email == email)
            )
        )
        found = sorted(rows.all(), key=lambda row: row.auth_id != auth_id)
        return Account(user_id=found[0].id, role=found[0].role) if found else None

    async def add_teacher(self, *, auth_id: str, email: str, full_name: str | None) -> Account:
        user = User(auth_id=auth_id, email=email, full_name=full_name, role=ROLE_TEACHER)
        self._db.add(user)
        await self._db.flush()
        return Account(user_id=user.id, role=user.role)

    async def end_expired_sessions(self, user_id: uuid.UUID, now: datetime) -> None:
        await self._db.execute(
            delete(SignInSession).where(
                SignInSession.user_id == user_id, SignInSession.expires_at <= now
            )
        )

    def stage_session(
        self, *, user_id: uuid.UUID, token_hash: str, now: datetime, expires_at: datetime
    ) -> None:
        self._db.add(
            SignInSession(
                user_id=user_id, token_hash=token_hash, created_at=now, expires_at=expires_at
            )
        )

    async def end_session(self, token_hash: str) -> None:
        await self._db.execute(delete(SignInSession).where(SignInSession.token_hash == token_hash))
