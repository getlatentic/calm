"""Who is calling a tool, and whether they may.

An outside client names its caller with an access code, as the app does: the
``x-teacher-code`` header or ``Authorization: Bearer <code>``. The app's own writer runs in
this process after the app has already authorised the request that started it, so it calls
as the app and is not checked again.
"""

from __future__ import annotations

from collections.abc import Iterator, Mapping
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass

from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.application.ownership import (
    teacher_owns_plan_version,
)
from app.shared.auth import ROLE_TEACHER, Actor, actor_for_code
from app.shared.authz import enforce

#: What the app's own writer records as having made its drafts.
APP = "app"

_in_process: ContextVar[bool] = ContextVar("content_engine_in_process", default=False)


class PermissionRefusedError(Exception):
    """The caller's role or classes do not allow the call."""


@dataclass(frozen=True)
class Caller:
    #: Who a draft is recorded as started by; only they work on it.
    by: str
    #: The signed-in person, or ``None`` for the app's own writer.
    actor: Actor | None


@contextmanager
def as_the_app() -> Iterator[None]:
    """Run the app's own writer: every tool it calls in this context calls as the app."""
    token = _in_process.set(True)
    try:
        yield
    finally:
        _in_process.reset(token)


def _code(headers: Mapping[str, str] | None) -> str | None:
    if not headers:
        return None
    lowered = {name.lower(): value for name, value in headers.items()}
    if lowered.get("x-teacher-code"):
        return lowered["x-teacher-code"]
    scheme, _, token = lowered.get("authorization", "").partition(" ")
    return token.strip() if scheme.lower() == "bearer" and token.strip() else None


async def caller(db: AsyncSession, headers: Mapping[str, str] | None) -> Caller:
    """The app's own writer, else the person the request's access code names."""
    if _in_process.get():
        return Caller(by=APP, actor=None)
    actor = await actor_for_code(db, _code(headers))
    return Caller(by=actor.auth_id, actor=actor)


async def permit(
    db: AsyncSession, caller: Caller, act: str, *, plan_version_id: str | None = None
) -> None:
    """Refuse what the caller's role or classes do not allow."""
    actor = caller.actor
    if actor is None:
        return
    try:
        await enforce(actor, obj="content:*", act=act, db=db)
    except HTTPException as error:
        raise PermissionRefusedError(str(error.detail)) from error
    if (
        plan_version_id is not None
        and actor.role == ROLE_TEACHER
        and actor.teacher_id is not None
        and not await teacher_owns_plan_version(
            db, teacher_id=actor.teacher_id, plan_version_id=plan_version_id
        )
    ):
        raise PermissionRefusedError(f"plan version {plan_version_id} is not one of your classes'")
