"""Who is calling a tool, and whether they may.

An outside client names its caller as the app does: an access code in ``x-teacher-code``, or
``Authorization: Bearer`` with a sign-in session or an access code. The app's own writer runs in
this process after the app has already authorised the request that started it, so it calls
as the app and is not checked by role again. In a chat about one lesson it may reach that lesson
and no other.
"""

from __future__ import annotations

import uuid
from collections.abc import Generator, Mapping
from contextlib import contextmanager
from contextvars import ContextVar
from dataclasses import dataclass

from calm.engine.server import AccessRefusedError
from fastapi import HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.application.ownership import (
    lesson_of_plan_version,
    teacher_owns_lesson_period,
    teacher_owns_plan_version,
)
from app.shared.auth import Actor, actor_for_credentials
from app.shared.authz import enforce
from app.shared.roles import ROLE_TEACHER

#: What the app's own writer records as having made its drafts.
APP = "app"

#: Set while the app's own writer runs: the teacher it writes for, or "" for none.
_in_process: ContextVar[str | None] = ContextVar("content_engine_in_process", default=None)
#: Set while the app's writer answers a message in a chat: that chat.
_in_chat: ContextVar[str | None] = ContextVar("content_engine_in_chat", default=None)
#: Set with the chat when the chat is about one lesson: that lesson.
_in_chat_lesson: ContextVar[str | None] = ContextVar("content_engine_in_chat_lesson", default=None)


#: What the teacher chose for the message each chat is answering, by chat. The writer's connection
#: outlives a message, so this is read when a call is made, not when the connection opened.
_CHOSEN: dict[str, frozenset[tuple[str, int]]] = {}


@contextmanager
def chosen_in(chat_id: str, chosen: frozenset[tuple[str, int]]) -> Generator[None]:
    """For the message a chat is answering, only these ``(content_id, version)`` bases are hers."""
    _CHOSEN[chat_id] = chosen
    try:
        yield
    finally:
        _CHOSEN.pop(chat_id, None)


#: The drafts each chat had open when the message it is answering came, by chat. They were left
#: by an earlier turn, so they do not stop this turn starting a draft.
_LEFT_OPEN: dict[str, frozenset[str]] = {}


@contextmanager
def left_open_in(chat_id: str, left_open: frozenset[str]) -> Generator[None]:
    """For the message a chat is answering, the drafts an earlier turn left open."""
    _LEFT_OPEN[chat_id] = left_open
    try:
        yield
    finally:
        _LEFT_OPEN.pop(chat_id, None)


def left_open(chat_id: str) -> frozenset[str]:
    """The drafts the chat had open when the message it is answering came."""
    return _LEFT_OPEN.get(chat_id, frozenset())


class PermissionRefusedError(AccessRefusedError):
    """The caller's role or classes do not allow the call."""


@dataclass(frozen=True)
class Caller:
    #: Who a draft is recorded as started by; only they work on it.
    by: str
    #: The signed-in person, or ``None`` for the app's own writer.
    actor: Actor | None
    #: The teacher whose work this is, recorded as the author of what it saves.
    author: str | None = None
    #: The chat the work answers a message in; versions it saves say so.
    chat_id: str | None = None
    #: What the teacher chose for the message being answered, where only she may choose.
    chosen: frozenset[tuple[str, int]] | None = None
    #: The lesson the chat is about, which a draft started without one is for.
    lesson_id: str | None = None


@contextmanager
def in_chat(chat_id: str, lesson_id: str | None = None) -> Generator[None]:
    """Run the app's writer for a message in a chat: what it saves records that chat."""
    chat_token = _in_chat.set(chat_id)
    lesson_token = _in_chat_lesson.set(lesson_id)
    try:
        yield
    finally:
        _in_chat_lesson.reset(lesson_token)
        _in_chat.reset(chat_token)


@contextmanager
def as_the_app(for_teacher: str | None = None) -> Generator[None]:
    """Run the app's own writer: every tool it calls in this context calls as the app.

    ``for_teacher`` is who asked for the work, already authorised by the app.
    """
    token = _in_process.set(for_teacher or "")
    try:
        yield
    finally:
        _in_process.reset(token)


def _credentials(headers: Mapping[str, str] | None) -> tuple[str | None, str | None]:
    lowered = {name.lower(): value for name, value in (headers or {}).items()}
    return lowered.get("x-teacher-code") or None, lowered.get("authorization") or None


async def caller(db: AsyncSession, headers: Mapping[str, str] | None) -> Caller:
    """The app's own writer, else the person the request's access code names."""
    for_teacher = _in_process.get()
    if for_teacher is not None:
        chat = _in_chat.get()
        return Caller(
            by=APP,
            actor=None,
            author=for_teacher or None,
            chat_id=chat,
            chosen=_CHOSEN.get(chat) if chat else None,
            lesson_id=_in_chat_lesson.get(),
        )
    code, authorization = _credentials(headers)
    actor = await actor_for_credentials(db, code=code, authorization=authorization)
    author = str(actor.teacher_id) if actor.teacher_id is not None else None
    return Caller(by=actor.auth_id, actor=actor, author=author)


_ANOTHER_LESSON = "this chat is about one lesson; it cannot reach another"


def _is_the_chat_lesson(caller: Caller, lesson: str | uuid.UUID) -> bool:
    """Whether ``lesson``, in any spelling of a UUID, is the lesson the caller's chat is about."""
    try:
        return uuid.UUID(str(lesson)) == uuid.UUID(str(caller.lesson_id))
    except ValueError:
        return False


async def _confine_to_chat_lesson(
    db: AsyncSession, caller: Caller, *, plan_version_id: str | None
) -> None:
    """Refuse a plan version of any lesson but the one the app's writer's chat is about."""
    if caller.lesson_id is None or plan_version_id is None:
        return
    lesson = await lesson_of_plan_version(db, plan_version_id)
    if lesson is not None and not _is_the_chat_lesson(caller, lesson):
        raise PermissionRefusedError(_ANOTHER_LESSON)


async def permit(
    db: AsyncSession,
    caller: Caller,
    act: str,
    *,
    plan_version_id: str | None = None,
    obj: str = "content:*",
) -> None:
    """Refuse what the caller's role or classes do not allow."""
    actor = caller.actor
    if actor is None:
        await _confine_to_chat_lesson(db, caller, plan_version_id=plan_version_id)
        return
    try:
        await enforce(actor, obj=obj, act=act, db=db)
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


async def permit_planning(db: AsyncSession, caller: Caller, session_id: str) -> None:
    """Refuse a plan for a lesson the caller may not plan: a teacher plans their own classes."""
    actor = caller.actor
    if actor is None:
        if caller.lesson_id is not None and not _is_the_chat_lesson(caller, session_id):
            raise PermissionRefusedError(_ANOTHER_LESSON)
        return
    try:
        await enforce(actor, obj="lesson_plan:*", act="author_plan", db=db)
    except HTTPException as error:
        raise PermissionRefusedError(str(error.detail)) from error
    if actor.role != ROLE_TEACHER or actor.teacher_id is None:
        return
    try:
        lesson_period_id = uuid.UUID(session_id)
    except ValueError as error:
        raise PermissionRefusedError(f"there is no lesson {session_id!r}") from error
    if not await teacher_owns_lesson_period(
        db, teacher_id=actor.teacher_id, lesson_period_id=lesson_period_id
    ):
        raise PermissionRefusedError(f"lesson {session_id} is not one of your classes'")
