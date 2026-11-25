"""Composition for the self-study routes, and who the caller is: a guest, by their token."""

from __future__ import annotations

from fastapi import Depends, Header, HTTPException, Request
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.self_study.application.answers import SubmitAnswers
from app.domains.self_study.application.guests import AdmitGuest
from app.domains.self_study.application.overview import SelfStudyOverview
from app.domains.self_study.application.questions import AskAboutNote
from app.domains.self_study.application.reading import ListGuestSessions, ReadSession, RecordReading
from app.domains.self_study.application.sessions import StartSession
from app.domains.self_study.application.topics import ListTopics
from app.domains.self_study.domain.rules import hash_secret
from app.domains.self_study.infrastructure.store import SqlAlchemySelfStudyStore
from app.domains.self_study.infrastructure.tutor import SectionTutor
from app.domains.tutor.services.tutor_answer_service import TutorAnswerService

GUEST_HEADER = "x-self-study-guest"
_LOCAL = {"127.0.0.1", "::1"}


def self_study_store(db: AsyncSession = Depends(get_db)) -> SqlAlchemySelfStudyStore:
    return SqlAlchemySelfStudyStore(db)


def client_address(request: Request) -> str:
    """The guest's address: nginx's X-Real-IP, trusted only when the request came through it."""
    direct = request.client.host if request.client else ""
    forwarded = request.headers.get("x-real-ip", "")
    return forwarded if direct in _LOCAL and forwarded else direct


async def require_guest(
    token: str | None = Header(default=None, alias=GUEST_HEADER),
    store: SqlAlchemySelfStudyStore = Depends(self_study_store),
) -> str:
    """The guest's id, or 401: a guest is known only by the token the browser keeps."""
    guest = await store.guest_for_token(hash_secret(token)) if token else None
    if guest is None:
        raise HTTPException(status_code=401, detail="guest_unknown")
    return guest


def list_topics(store: SqlAlchemySelfStudyStore = Depends(self_study_store)) -> ListTopics:
    return ListTopics(store)


def admit_guest(store: SqlAlchemySelfStudyStore = Depends(self_study_store)) -> AdmitGuest:
    return AdmitGuest(store)


def start_session(store: SqlAlchemySelfStudyStore = Depends(self_study_store)) -> StartSession:
    return StartSession(store)


def submit_answers(store: SqlAlchemySelfStudyStore = Depends(self_study_store)) -> SubmitAnswers:
    return SubmitAnswers(store)


def read_session(store: SqlAlchemySelfStudyStore = Depends(self_study_store)) -> ReadSession:
    return ReadSession(store)


def list_guest_sessions(
    store: SqlAlchemySelfStudyStore = Depends(self_study_store),
) -> ListGuestSessions:
    return ListGuestSessions(store)


def record_reading(store: SqlAlchemySelfStudyStore = Depends(self_study_store)) -> RecordReading:
    return RecordReading(store)


def ask_about_note(store: SqlAlchemySelfStudyStore = Depends(self_study_store)) -> AskAboutNote:
    # The tutor opens a language model, so it is built only for a question.
    return AskAboutNote(store, SectionTutor(TutorAnswerService()))


def self_study_overview(
    store: SqlAlchemySelfStudyStore = Depends(self_study_store),
) -> SelfStudyOverview:
    return SelfStudyOverview(store)
