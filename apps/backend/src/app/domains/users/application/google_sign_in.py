"""Sign in with Google: find or create the person's account, then open a session.

Anyone with a Google account may sign in. A new person becomes a teacher with a class of their
own (a copy of the seeded JSS1 Mathematics class). Someone whose verified Google email already
belongs to an account signs in to that account, with the role it has.
"""

from __future__ import annotations

import secrets
import uuid
from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.school.application.personal_workspace import create_personal_workspace
from app.domains.users.application.session_tokens import hash_token
from app.domains.users.application.sign_in_accounts import (
    ROLE_TEACHER,
    Account,
    GoogleIdentity,
    SignInAccounts,
)
from app.shared.authz import grant_role_to_user
from app.shared.time import utc_now


@dataclass(frozen=True)
class SignedIn:
    user_id: uuid.UUID
    role: str
    session_token: str
    created: bool


def _auth_id(identity: GoogleIdentity) -> str:
    return f"google|{identity.uid}"


async def _create_teacher(
    db: AsyncSession, accounts: SignInAccounts, identity: GoogleIdentity
) -> Account:
    account = await accounts.add_teacher(
        auth_id=_auth_id(identity), email=identity.email, full_name=identity.name
    )
    try:
        await create_personal_workspace(
            db,
            teacher_id=account.user_id,
            teacher_name=identity.name or identity.email.split("@")[0],
        )
        await db.commit()
    except Exception:
        # Nothing of a half-made account stays: no user without a workspace of their own.
        await db.rollback()
        raise
    await grant_role_to_user(user_id=account.user_id, user_role=ROLE_TEACHER)
    return account


async def _account(
    db: AsyncSession, accounts: SignInAccounts, identity: GoogleIdentity
) -> tuple[Account, bool]:
    existing = await accounts.find(auth_id=_auth_id(identity), email=identity.email)
    if existing is not None:
        return existing, False
    try:
        return await _create_teacher(db, accounts, identity), True
    except IntegrityError:
        # The same person signing in twice at once: the other request made the account.
        await db.rollback()
        existing = await accounts.find(auth_id=_auth_id(identity), email=identity.email)
        if existing is None:
            raise
        return existing, False


async def sign_in_with_google(
    db: AsyncSession, accounts: SignInAccounts, identity: GoogleIdentity
) -> SignedIn:
    account, created = await _account(db, accounts, identity)
    now = utc_now()
    token = secrets.token_urlsafe(32)
    await accounts.end_expired_sessions(account.user_id, now)
    accounts.stage_session(
        user_id=account.user_id,
        token_hash=hash_token(token),
        now=now,
        expires_at=now + timedelta(days=CONFIG.sign_in.session_days),
    )
    await db.commit()
    return SignedIn(
        user_id=account.user_id, role=account.role, session_token=token, created=created
    )


async def sign_out(db: AsyncSession, accounts: SignInAccounts, token: str) -> None:
    await accounts.end_session(hash_token(token))
    await db.commit()
