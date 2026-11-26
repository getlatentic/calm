"""Starting a guest's session: the lesson's class note at once, or written first if it has none."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from calm.json_types import JsonObject

from app.domains.self_study.application.errors import NOT_OFFERED, TOO_MANY, SelfStudyError
from app.domains.self_study.application.types import SessionRecord, SessionView, Topic
from app.domains.self_study.application.views import note_steps, session_view
from app.domains.self_study.domain.rules import SESSIONS_PER_GUEST, WINDOW, SessionStatus


class SessionStartStore(Protocol):
    async def offered_lesson(self, plan_version_id: str) -> Topic | None: ...

    async def class_note(self, plan_version_id: str) -> JsonObject | None: ...

    async def sessions_by_guest_since(self, guest_id: str, since: datetime) -> int: ...

    def add_session(self, record: SessionRecord) -> None: ...

    def queue_note(self, session_id: str) -> None: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


@dataclass(frozen=True)
class StartSessionInput:
    guest_id: str
    plan_version_id: str
    now: datetime


class StartSession:
    """Opens the lesson's class note straight away.

    A lesson without one gets one written from its plan, which the lesson then keeps, so only
    its first guest waits.
    """

    def __init__(self, store: SessionStartStore) -> None:
        self._store = store

    async def __call__(self, request: StartSessionInput) -> SessionView:
        lesson = await self._store.offered_lesson(request.plan_version_id)
        if lesson is None:
            raise SelfStudyError(NOT_OFFERED)
        recent = await self._store.sessions_by_guest_since(request.guest_id, request.now - WINDOW)
        if recent >= SESSIONS_PER_GUEST:
            raise SelfStudyError(TOO_MANY)
        note = await self._store.class_note(request.plan_version_id)
        record = SessionRecord(
            session_id=uuid.uuid4().hex,
            guest_id=request.guest_id,
            plan_version_id=request.plan_version_id,
            title=lesson.title,
            status=SessionStatus.WRITING if note is None else SessionStatus.READY,
            sections_total=None if note is None else len(note_steps(note)),
            manifest=note,
            sections_read=0,
            failure=None,
            created_at=request.now,
        )
        self._store.add_session(record)
        if note is None:
            self._store.queue_note(record.session_id)
        await self._store.commit()
        return session_view(record)
