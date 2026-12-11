"""Who is calling, and the role-based checks on it.

A caller is identified one of two ways. Someone who signed in with Google sends
``Authorization: Bearer <session token>``, which resolves through ``sign_in_sessions``.
A study account, a plugin or the MCP server sends an access code in ``x-teacher-code`` (or as
the bearer token), which resolves to the user whose ``access_code_hash`` is the code's hash.
The user's ``role`` column drives authorization.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import timedelta

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.db.deps import get_db
from app.domains.learners.models.sign_in import LearnerSignIn
from app.domains.users.application.access_codes import hash_access_code
from app.domains.users.application.session_tokens import hash_token
from app.domains.users.infrastructure import sign_in_store
from app.domains.users.infrastructure.repository import UserRepository
from app.domains.users.models import User
from app.shared.guests import is_guest
from app.shared.roles import (
    ROLE_ADMIN,
    ROLE_ANONYMOUS,
    ROLE_RESEARCH_MANAGER,
    ROLE_STUDENT,
    ROLE_TEACHER,
)
from app.shared.time import utc_now

_GUEST_RENEWAL = timedelta(hours=1)


@dataclass(frozen=True)
class Actor:
    """The resolved caller behind a request."""

    role: str
    auth_id: str
    teacher_id: uuid.UUID | None = None
    email: str | None = None
    full_name: str | None = None
    #: A learner still on their starting password: they change it before anything else.
    password_change_required: bool = False

    @property
    def is_research_manager(self) -> bool:
        return self.role == ROLE_RESEARCH_MANAGER

    @property
    def is_guest(self) -> bool:
        """Opened from the guest link: their model work is counted against a daily allowance."""
        return is_guest(self.auth_id)

    @property
    def display_name(self) -> str:
        """A human label for this actor (for ``approved_by`` etc.)."""
        return self.full_name or self.email or self.auth_id.partition("|")[2] or self.auth_id


def bearer_token(authorization: str | None) -> str | None:
    """The token in an ``Authorization: Bearer <token>`` header, if it is one."""
    scheme, _, token = (authorization or "").partition(" ")
    return (token.strip() or None) if scheme.lower() == "bearer" else None


async def actor_for_credentials(
    db: AsyncSession, *, code: str | None, authorization: str | None
) -> Actor:
    """The caller a request's credentials name.

    A bearer token is a sign-in session, or else an access code: the Claude Code and Codex
    plugins send their access code that way. ``x-teacher-code`` is always an access code.
    No credential, an unknown one or an ended session yields an anonymous actor rather than
    a privileged default, so gated routes fail closed.
    """
    token = bearer_token(authorization)
    if token:
        actor = await actor_for_session(db, token)
        if actor.role != ROLE_ANONYMOUS:
            return actor
        return await actor_for_code(db, token)
    return await actor_for_code(db, code)


async def get_actor(
    x_teacher_code: str | None = Header(default=None, alias="x-teacher-code"),
    authorization: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
) -> Actor:
    """Resolve the caller from the request's credentials (``actor_for_credentials``)."""
    return await actor_for_credentials(db, code=x_teacher_code, authorization=authorization)


def _actor_for(user: User, *, password_change_required: bool = False) -> Actor:
    return Actor(
        role=user.role,
        auth_id=user.auth_id,
        teacher_id=user.id,
        email=user.email,
        full_name=getattr(user, "full_name", None),
        password_change_required=password_change_required,
    )


async def actor_for_session(db: AsyncSession, token: str) -> Actor:
    """The caller a session token names; anonymous once the session has ended."""
    now = utc_now()
    token_hash = hash_token(token)
    user = await sign_in_store.user_for_session(db, token_hash, now)
    if user is None:
        return Actor(role=ROLE_ANONYMOUS, auth_id="anonymous")
    if is_guest(user.auth_id):
        # A guest's class lasts while it is used: each use moves its end on, an hour at a time.
        idle = timedelta(days=CONFIG.guest_teachers.idle_days)
        await sign_in_store.keep_session_until(
            db, token_hash, now + idle, unless_after=now + idle - _GUEST_RENEWAL
        )
    must_change = False
    if user.role == ROLE_STUDENT:
        must_change = bool(
            await db.scalar(
                select(LearnerSignIn.must_change).where(LearnerSignIn.user_id == user.id)
            )
        )
    return _actor_for(user, password_change_required=must_change)


async def actor_for_code(db: AsyncSession, code: str | None) -> Actor:
    """The caller an access code names; anonymous for no code or an unknown one."""
    if not code:
        return Actor(role=ROLE_ANONYMOUS, auth_id="anonymous")

    user = await UserRepository().get_user_by_access_code_hash(db, hash_access_code(code))
    if not user:
        return Actor(role=ROLE_ANONYMOUS, auth_id="anonymous")
    return _actor_for(user)


async def require_research_manager(actor: Actor = Depends(get_actor)) -> Actor:
    """Gate a route to research-manager actors; raise 403 otherwise."""
    if not actor.is_research_manager:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This action requires the research-manager role.",
        )
    return actor


def reading_scope(actor: Actor) -> uuid.UUID | None:
    """Whose workspaces bound what the caller may read; none for a researcher.

    Anyone else, an admin included, reads what belongs to the workspaces they are in, so with
    no user id they read nothing.
    """
    if actor.role == ROLE_RESEARCH_MANAGER:
        return None
    if actor.teacher_id is None:
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Sign in to read this.")
    return actor.teacher_id


async def require_teacher_or_manager(actor: Actor = Depends(get_actor)) -> Actor:
    """Gate to a signed-in teacher, admin or research-manager; raise 403 for anonymous.

    Used for actions that must be attributable to a real person — e.g. freezing
    (approving) a lesson plan, where ``approved_by`` has to be the actual teacher
    (an admin teaches too, or a research-manager acts on their behalf), not a free-text string.
    """
    if actor.role not in (ROLE_TEACHER, ROLE_ADMIN, ROLE_RESEARCH_MANAGER):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Sign in as the teacher (or a research-manager) to approve a lesson plan.",
        )
    return actor
