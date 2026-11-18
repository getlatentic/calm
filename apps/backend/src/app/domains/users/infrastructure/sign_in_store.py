"""The rows behind Google sign-in: users found by Google account or email, and sessions."""

from __future__ import annotations

import hashlib
import uuid
from datetime import datetime

from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.users.models import SignInSession, User


def hash_token(token: str) -> str:
    """A session token as it is stored: hashed, so the table alone cannot sign anyone in."""
    return hashlib.sha256(token.encode()).hexdigest()


async def user_by_auth_id(db: AsyncSession, auth_id: str) -> User | None:
    return (await db.execute(select(User).where(User.auth_id == auth_id))).scalars().first()


async def user_by_email(db: AsyncSession, email: str) -> User | None:
    return (await db.execute(select(User).where(User.email == email))).scalars().first()


async def user_for_session(db: AsyncSession, token_hash: str, now: datetime) -> User | None:
    found = await db.execute(
        select(User)
        .join(SignInSession, SignInSession.user_id == User.id)
        .where(SignInSession.token_hash == token_hash, SignInSession.expires_at > now)
    )
    return found.scalars().first()


def stage_session(
    db: AsyncSession, *, user_id: uuid.UUID, token_hash: str, now: datetime, expires_at: datetime
) -> None:
    db.add(
        SignInSession(user_id=user_id, token_hash=token_hash, created_at=now, expires_at=expires_at)
    )


async def end_session(db: AsyncSession, token_hash: str) -> None:
    await db.execute(delete(SignInSession).where(SignInSession.token_hash == token_hash))


async def end_expired_sessions(db: AsyncSession, user_id: uuid.UUID, now: datetime) -> None:
    await db.execute(
        delete(SignInSession).where(
            SignInSession.user_id == user_id, SignInSession.expires_at <= now
        )
    )
