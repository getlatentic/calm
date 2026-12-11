"""The rows behind Google sign-in: users found by Google account or email, sessions, handoffs."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import delete, or_, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.users.application.sign_in_accounts import (
    ROLE_TEACHER,
    Account,
    may_take_over_by_email,
)
from app.domains.users.models import SignInHandoff, SignInSession, User


async def user_for_session(db: AsyncSession, token_hash: str, now: datetime) -> User | None:
    found = await db.execute(
        select(User)
        .join(SignInSession, SignInSession.user_id == User.id)
        .where(SignInSession.token_hash == token_hash, SignInSession.expires_at > now)
    )
    return found.scalars().first()


async def keep_session_until(
    db: AsyncSession, token_hash: str, until: datetime, *, unless_after: datetime
) -> None:
    """Move a session's end on to ``until``, unless it already ends after ``unless_after``.

    The second bound keeps a busy session from writing its row on every request.
    """
    connection = await db.connection()
    moved = await connection.execute(
        update(SignInSession)
        .where(SignInSession.token_hash == token_hash, SignInSession.expires_at <= unless_after)
        .values(expires_at=until)
    )
    if moved.rowcount:
        await db.commit()


class SqlAlchemySignInAccounts:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def find(self, *, auth_id: str, email: str) -> Account | None:
        """The account of this Google account, else one with this email that may be claimed."""
        rows = await self._db.execute(
            select(User.id, User.role, User.auth_id).where(
                or_(User.auth_id == auth_id, User.email == email)
            )
        )
        found = sorted(
            (
                row
                for row in rows.all()
                if row.auth_id == auth_id or may_take_over_by_email(row.auth_id)
            ),
            key=lambda row: row.auth_id != auth_id,
        )
        if not found:
            return None
        return Account(user_id=found[0].id, role=found[0].role, auth_id=found[0].auth_id)

    async def add_teacher(self, *, auth_id: str, email: str, full_name: str | None) -> Account:
        user = User(auth_id=auth_id, email=email, full_name=full_name, role=ROLE_TEACHER)
        self._db.add(user)
        await self._db.flush()
        return Account(user_id=user.id, role=user.role, auth_id=user.auth_id)

    async def relink(self, user_id: uuid.UUID, auth_id: str) -> None:
        await self._db.execute(update(User).where(User.id == user_id).values(auth_id=auth_id))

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

    async def stage_handoff(
        self, *, user_id: uuid.UUID, code_hash: str, now: datetime, expires_at: datetime
    ) -> None:
        # Codes nobody came back for go when the next one is made; the index keeps it cheap.
        await self._db.execute(delete(SignInHandoff).where(SignInHandoff.expires_at <= now))
        self._db.add(SignInHandoff(code_hash=code_hash, user_id=user_id, expires_at=expires_at))

    async def take_handoff(self, code_hash: str, now: datetime) -> Account | None:
        found = (
            await self._db.execute(
                select(User.id, User.role, User.auth_id)
                .join(SignInHandoff, SignInHandoff.user_id == User.id)
                .where(SignInHandoff.code_hash == code_hash, SignInHandoff.expires_at > now)
            )
        ).first()
        if found is None:
            return None
        # Through the session's connection, in its transaction: a cursor result has a rowcount.
        connection = await self._db.connection()
        taken = await connection.execute(
            delete(SignInHandoff).where(SignInHandoff.code_hash == code_hash)
        )
        # Two requests with one code: only the one whose delete removed the row gets in.
        if taken.rowcount != 1:
            return None
        return Account(user_id=found.id, role=found.role, auth_id=found.auth_id)
