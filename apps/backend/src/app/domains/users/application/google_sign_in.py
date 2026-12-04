"""Sign in with Google: find or create the person's account, then open a session.

Anyone with a Google account may sign in. A new person becomes a teacher with a workspace of
their own, and a class in it when there is only one curriculum to set one up from. Someone whose
verified Google email already belongs to an account signs in to that account, with the role it
has. The finished sign-in reaches the frontend as a code that opens one session, once, so the
session token itself never travels in a URL.
"""

from __future__ import annotations

import logging
import secrets
import uuid
from dataclasses import dataclass
from datetime import timedelta

from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.domains.school.application.class_setup import set_up_first_class
from app.domains.school.application.class_setup_ports import ClassSetupStore
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.application.personal_workspace import (
    create_personal_workspace,
    owns_a_workspace,
)
from app.domains.school.application.workspaces import Person
from app.domains.users.application.session_tokens import hash_token
from app.domains.users.application.sign_in_accounts import (
    GOOGLE_PREFIX,
    ROLE_ADMIN,
    ROLE_TEACHER,
    Account,
    EmailInUseError,
    GoogleIdentity,
    SignInAccounts,
)
from app.shared.authz import grant_role_to_user
from app.shared.time import utc_now

logger = logging.getLogger(__name__)


@dataclass(frozen=True)
class SignedIn:
    user_id: uuid.UUID
    role: str
    session_token: str


# Accounts a Google sign-in may take over by email: one an admin added before its first
# sign-in, and one made through Firebase, whose ``google|`` id is a Firebase uid. An account
# already bound to a Google account is never found by email, so it is not taken over.
_RELINKABLE = ("email|", GOOGLE_PREFIX)


def _auth_id(identity: GoogleIdentity) -> str:
    return f"google|{identity.uid}"


async def _relinked(accounts: SignInAccounts, account: Account, auth_id: str) -> Account:
    if account.auth_id == auth_id or not account.auth_id.startswith(_RELINKABLE):
        return account
    await accounts.relink(account.user_id, auth_id)
    return Account(user_id=account.user_id, role=account.role, auth_id=auth_id)


def _name(identity: GoogleIdentity) -> str:
    return identity.name or identity.email.split("@")[0]


async def _first_class(
    classes: ClassSetupStore, school_id: uuid.UUID, user_id: uuid.UUID, identity: GoogleIdentity
) -> None:
    """Set up the teacher's class when nothing needs choosing; else class setup asks them."""
    teacher = Person(user_id=user_id, name=_name(identity), email=identity.email)
    try:
        await set_up_first_class(
            classes, school_id=school_id, caller=teacher, today=utc_now().date()
        )
    except (SchoolApplicationError, LookupError):
        # Signing in still works: the teacher sets the class up themselves.
        await classes.rollback()
        logger.exception("sign-in: no class was set up for %s", user_id)


async def _create_teacher(
    db: AsyncSession, accounts: SignInAccounts, classes: ClassSetupStore, identity: GoogleIdentity
) -> Account:
    account = await accounts.add_teacher(
        auth_id=_auth_id(identity), email=identity.email, full_name=identity.name
    )
    try:
        school_id = await create_personal_workspace(
            db, teacher_id=account.user_id, teacher_name=_name(identity)
        )
        await db.commit()
    except Exception:
        # Nothing of a half-made account stays: no user without a workspace of their own.
        await db.rollback()
        raise
    await grant_role_to_user(user_id=account.user_id, user_role=ROLE_TEACHER)
    await _first_class(classes, school_id, account.user_id, identity)
    return account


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
    await _first_class(classes, school_id, account.user_id, identity)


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
        return await _create_teacher(db, accounts, classes, identity), True
    except IntegrityError:
        # The same person signing in twice at once: the other request made the account.
        await db.rollback()
        existing = await accounts.find(auth_id=_auth_id(identity), email=identity.email)
        if existing is None:
            raise EmailInUseError(identity.email) from None
        return existing, False


async def hand_off_google_sign_in(
    db: AsyncSession, accounts: SignInAccounts, classes: ClassSetupStore, identity: GoogleIdentity
) -> str:
    """The code the frontend trades for a session in ``identity``'s account."""
    account, _created = await _account(db, accounts, classes, identity)
    now = utc_now()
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
