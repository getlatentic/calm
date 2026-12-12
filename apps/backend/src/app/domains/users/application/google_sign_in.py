"""Sign in with Google: find or create the person's account, then open a session.

Anyone with a Google account may sign in. A new person becomes a teacher with a workspace of
their own, and a class in it when there is only one curriculum to set one up from. Someone whose
verified Google email already belongs to an account signs in to that account, with the role it
has. The finished sign-in reaches the frontend as a code that opens one session, once, so the
session token itself never travels in a URL.
"""

from __future__ import annotations

import secrets
import uuid
from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.school.application.class_setup_ports import ClassSetupStore
from app.domains.school.application.personal_workspace import (
    create_personal_workspace,
    owns_a_workspace,
)
from app.domains.school.application.workspaces import Person
from app.domains.users.application.guest_handover import GuestHandover, claimed_guest, hand_over
from app.domains.users.application.new_teacher import NewTeacher, create_teacher, first_class
from app.domains.users.application.session_tokens import hash_token
from app.domains.users.application.sign_in_accounts import (
    ROLE_ADMIN,
    ROLE_TEACHER,
    Account,
    EmailInUseError,
    GoogleIdentity,
    SignInAccounts,
    may_take_over_by_email,
)
from app.shared.authz import grant_role_to_user
from app.shared.time import utc_now


@dataclass(frozen=True)
class SignedIn:
    user_id: uuid.UUID
    role: str
    session_token: str


def _auth_id(identity: GoogleIdentity) -> str:
    return f"google|{identity.uid}"


async def _relinked(accounts: SignInAccounts, account: Account, auth_id: str) -> Account:
    if account.auth_id == auth_id or not may_take_over_by_email(account.auth_id):
        return account
    await accounts.relink(account.user_id, auth_id)
    return Account(user_id=account.user_id, role=account.role, auth_id=auth_id)


def _name(identity: GoogleIdentity) -> str:
    return identity.name or identity.email.split("@")[0]


def _new_teacher(identity: GoogleIdentity) -> NewTeacher:
    return NewTeacher(
        auth_id=_auth_id(identity),
        email=identity.email,
        name=_name(identity),
        full_name=identity.name,
    )


def _person(user_id: uuid.UUID, identity: GoogleIdentity) -> Person:
    return Person(user_id=user_id, name=_name(identity), email=identity.email)


# Roles that teach in a workspace of their own. An admin teaches too.
_TEACHES = (ROLE_TEACHER, ROLE_ADMIN)


async def _with_own_workspace(
    db: AsyncSession, classes: ClassSetupStore, account: Account, identity: GoogleIdentity
) -> None:
    """Give an existing teacher or admin who owns no workspace one, as a new teacher has.

    Two sign-ins at once both try; the workspace code is unique, so the second finds the first's.
    """
    if account.role not in _TEACHES or await owns_a_workspace(db, account.user_id):
        return
    try:
        school_id = await create_personal_workspace(
            db, teacher_id=account.user_id, teacher_name=_name(identity)
        )
        await db.commit()
    except IntegrityError:
        await db.rollback()
        if not await owns_a_workspace(db, account.user_id):
            raise
        return
    await first_class(classes, school_id, _person(account.user_id, identity))


async def _account(
    db: AsyncSession, accounts: SignInAccounts, classes: ClassSetupStore, identity: GoogleIdentity
) -> tuple[Account, bool]:
    existing = await accounts.find(auth_id=_auth_id(identity), email=identity.email)
    if existing is not None:
        account = await _relinked(accounts, existing, _auth_id(identity))
        if account.role in _TEACHES:
            # Repairs a grant a failed first sign-in left unmade.
            await grant_role_to_user(user_id=account.user_id, user_role=account.role)
        await _with_own_workspace(db, classes, account, identity)
        return account, False
    try:
        return await create_teacher(db, accounts, classes, _new_teacher(identity)), True
    except IntegrityError:
        # The same person signing in twice at once: the other request made the account.
        await db.rollback()
        existing = await accounts.find(auth_id=_auth_id(identity), email=identity.email)
        if existing is None:
            raise EmailInUseError(identity.email) from None
        return existing, False


async def _guest_handed_over(
    db: AsyncSession,
    accounts: SignInAccounts,
    handover: GuestHandover,
    guest_id: uuid.UUID,
    identity: GoogleIdentity,
) -> Account:
    """The Google account, holding what the guest made: their own account, or one that exists.

    A learner's account teaches no classes, so a guest who signs in as one keeps their work.
    """
    teacher = _new_teacher(identity)
    existing = await accounts.find(auth_id=teacher.auth_id, email=identity.email)
    if existing is not None:
        existing = await _relinked(accounts, existing, teacher.auth_id)
        if existing.role not in _TEACHES:
            await db.commit()
            return existing
    owner = await hand_over(handover, guest_id, teacher, existing.user_id if existing else None)
    await db.commit()
    account = existing or Account(user_id=owner, role=ROLE_TEACHER, auth_id=teacher.auth_id)
    await grant_role_to_user(user_id=account.user_id, user_role=account.role)
    return account


async def hand_off_google_sign_in(
    db: AsyncSession,
    accounts: SignInAccounts,
    classes: ClassSetupStore,
    identity: GoogleIdentity,
    *,
    guests: GuestHandover | None = None,
    guest_claim: str | None = None,
) -> str:
    """The code the frontend trades for a session in ``identity``'s account.

    A sign-in started by a guest carries their claim, and their work goes with them.
    """
    now = utc_now()
    guest_id = await claimed_guest(guests, guest_claim, now) if guests else None
    if guests is not None and guest_id is not None:
        account = await _guest_handed_over(db, accounts, guests, guest_id, identity)
    else:
        account, _created = await _account(db, accounts, classes, identity)
    code = secrets.token_urlsafe(32)
    await accounts.stage_handoff(
        user_id=account.user_id,
        code_hash=hash_token(code),
        now=now,
        expires_at=now + timedelta(seconds=CONFIG.sign_in.handoff_seconds),
    )
    await db.commit()
    return code


async def open_handed_off_session(
    db: AsyncSession, accounts: SignInAccounts, code: str
) -> SignedIn | None:
    """A new session for the account ``code`` names; None once it is used or has expired."""
    now = utc_now()
    account = await accounts.take_handoff(hash_token(code), now)
    if account is None:
        return None
    token = secrets.token_urlsafe(32)
    await accounts.end_expired_sessions(account.user_id, now)
    accounts.stage_session(
        user_id=account.user_id,
        token_hash=hash_token(token),
        now=now,
        expires_at=now + timedelta(days=CONFIG.sign_in.session_days),
    )
    await db.commit()
    return SignedIn(user_id=account.user_id, role=account.role, session_token=token)


async def sign_out(db: AsyncSession, accounts: SignInAccounts, token: str) -> None:
    await accounts.end_session(hash_token(token))
    await db.commit()
