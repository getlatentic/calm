"""Sign in with Google: find or create the person's account, then open a session.

Anyone with a Google account may sign in. A new person becomes a teacher with a class of their
own (a copy of the seeded JSS1 Mathematics class). Someone whose verified Google email already
belongs to an account signs in to that account, with the role it has.
"""

from __future__ import annotations

import secrets
from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.school.application.own_class_provisioning import provision_own_class
from app.domains.users.infrastructure import sign_in_store as store
from app.domains.users.infrastructure.firebase_tokens import GoogleIdentity
from app.domains.users.models import User
from app.shared.authz import grant_role_to_user
from app.shared.time import utc_now

ROLE_TEACHER = "teacher"


@dataclass(frozen=True)
class SignedIn:
    user: User
    session_token: str
    created: bool


async def _existing(db: AsyncSession, identity: GoogleIdentity) -> User | None:
    return await store.user_by_auth_id(db, f"google|{identity.uid}") or await store.user_by_email(
        db, identity.email
    )


async def _create_teacher(db: AsyncSession, identity: GoogleIdentity) -> User:
    user = User(
        auth_id=f"google|{identity.uid}",
        email=identity.email,
        full_name=identity.name,
        role=ROLE_TEACHER,
    )
    db.add(user)
    try:
        await db.flush()
        await provision_own_class(db, user)
        await db.commit()
    except Exception:
        # Nothing of a half-made account stays: no user without a class to teach.
        await db.rollback()
        raise
    await grant_role_to_user(user_id=user.id, user_role=ROLE_TEACHER)
    return user


async def _account(db: AsyncSession, identity: GoogleIdentity) -> tuple[User, bool]:
    existing = await _existing(db, identity)
    if existing is not None:
        return existing, False
    try:
        return await _create_teacher(db, identity), True
    except IntegrityError:
        # The same person signing in twice at once: the other request made the account.
        await db.rollback()
        existing = await _existing(db, identity)
        if existing is None:
            raise
        return existing, False


async def sign_in_with_google(db: AsyncSession, identity: GoogleIdentity) -> SignedIn:
    user, created = await _account(db, identity)
    now = utc_now()
    token = secrets.token_urlsafe(32)
    await store.end_expired_sessions(db, user.id, now)
    store.stage_session(
        db,
        user_id=user.id,
        token_hash=store.hash_token(token),
        now=now,
        expires_at=now + timedelta(days=CONFIG.sign_in.session_days),
    )
    await db.commit()
    return SignedIn(user=user, session_token=token, created=created)


async def user_for_session_token(db: AsyncSession, token: str) -> User | None:
    return await store.user_for_session(db, store.hash_token(token), utc_now())


async def sign_out(db: AsyncSession, token: str) -> None:
    await store.end_session(db, store.hash_token(token))
    await db.commit()
