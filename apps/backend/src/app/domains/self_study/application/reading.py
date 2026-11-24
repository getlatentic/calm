"""What a guest reads back: one session as it stands, their sessions, and how far they read."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from app.domains.self_study.application.errors import NOT_FOUND, SelfStudyError
from app.domains.self_study.application.sessions import check_questions
from app.domains.self_study.application.types import (
    OfferedLesson,
    SessionRecord,
    SessionSummary,
    SessionView,
)
from app.domains.self_study.application.views import session_view
from app.domains.self_study.domain.rules import SessionStatus


class SessionReader(Protocol):
    async def guest_session(self, guest_id: str, session_id: str) -> SessionRecord | None: ...

    async def offered_lesson(self, plan_version_id: str) -> OfferedLesson | None: ...

    async def guest_sessions(self, guest_id: str) -> list[SessionRecord]: ...


@dataclass(frozen=True)
class GuestSession:
    guest_id: str
    session_id: str


class ReadSession:
    def __init__(self, reader: SessionReader) -> None:
        self._reader = reader

    async def __call__(self, request: GuestSession) -> SessionView:
        session = await self._reader.guest_session(request.guest_id, request.session_id)
        if session is None:
            raise SelfStudyError(NOT_FOUND)
        questions = []
        if session.status == SessionStatus.CHECKING:
            lesson = await self._reader.offered_lesson(session.plan_version_id)
            questions = check_questions(lesson, session) if lesson else []
        return session_view(session, questions)


class ListGuestSessions:
    def __init__(self, reader: SessionReader) -> None:
        self._reader = reader

    async def __call__(self, guest_id: str) -> list[SessionSummary]:
        return [
            SessionSummary(
                session_id=session.session_id,
                title=session.title,
                status=session.status,
                created_at=session.created_at,
            )
            for session in await self._reader.guest_sessions(guest_id)
        ]


class ReadingStore(Protocol):
    async def guest_session(self, guest_id: str, session_id: str) -> SessionRecord | None: ...

    async def record_reading(self, session_id: str, sections_read: int) -> None: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


@dataclass(frozen=True)
class RecordReadingInput:
    guest_id: str
    session_id: str
    sections_read: int


class RecordReading:
    """Keeps the furthest a guest has read, so a teacher can see whether notes are used."""

    def __init__(self, store: ReadingStore) -> None:
        self._store = store

    async def __call__(self, request: RecordReadingInput) -> None:
        session = await self._store.guest_session(request.guest_id, request.session_id)
        if session is None:
            raise SelfStudyError(NOT_FOUND)
        furthest = min(
            max(session.sections_read, request.sections_read), session.sections_total or 0
        )
        if furthest != session.sections_read:
            await self._store.record_reading(session.session_id, furthest)
            await self._store.commit()
