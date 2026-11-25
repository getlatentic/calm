"""Public self-study: anyone with the link may study the published lessons as a guest."""

from __future__ import annotations

from dataclasses import asdict
from typing import NoReturn

from calm.revision_note.domain.reading import for_reading
from fastapi import APIRouter, Depends, HTTPException, Request

from app.domains.self_study.api.deps import (
    admit_guest,
    ask_about_note,
    client_address,
    list_guest_sessions,
    list_topics,
    read_session,
    record_reading,
    require_guest,
    self_study_overview,
    start_session,
    submit_answers,
)
from app.domains.self_study.api.schemas import (
    AnswersIn,
    GuestOut,
    OverviewRowOut,
    QuestionIn,
    ReadingIn,
    SessionOut,
    SessionSummaryOut,
    StartSessionIn,
    TopicOut,
    TutorReplyOut,
)
from app.domains.self_study.application import errors
from app.domains.self_study.application.answers import SubmitAnswers, SubmitAnswersInput
from app.domains.self_study.application.errors import SelfStudyError
from app.domains.self_study.application.guests import AdmitGuest, AdmitGuestInput
from app.domains.self_study.application.overview import SelfStudyOverview
from app.domains.self_study.application.questions import AskAboutNote, AskAboutNoteInput
from app.domains.self_study.application.reading import (
    GuestSession,
    ListGuestSessions,
    ReadSession,
    RecordReading,
    RecordReadingInput,
)
from app.domains.self_study.application.sessions import StartSession, StartSessionInput
from app.domains.self_study.application.topics import ListTopics
from app.domains.self_study.application.types import SessionView
from app.shared.auth import Actor
from app.shared.authz import requires
from app.shared.time import utc_now

router = APIRouter(prefix="/self-study", tags=["self-study"])

_STATUS = {
    errors.NOT_OFFERED: 404,
    errors.NOT_FOUND: 404,
    errors.UNKNOWN_SECTION: 404,
    errors.NOT_CHECKING: 409,
    errors.NOT_READY: 409,
    errors.BAD_ANSWERS: 422,
    errors.TOO_MANY: 429,
}


def _refuse(error: SelfStudyError) -> NoReturn:
    raise HTTPException(status_code=_STATUS.get(error.reason, 400), detail=error.reason) from error


def _session_out(view: SessionView) -> SessionOut:
    """A session as the guest reads it: the note's text made reader-ready, like a class note."""
    readable = for_reading({"steps": list(view.steps)})["steps"]
    return SessionOut.model_validate({**asdict(view), "steps": readable})


@router.get("/topics", response_model=list[TopicOut])
async def topics(operation: ListTopics = Depends(list_topics)) -> list[TopicOut]:
    return [TopicOut.model_validate(asdict(topic)) for topic in await operation()]


@router.post("/guests", response_model=GuestOut, status_code=201)
async def new_guest(request: Request, operation: AdmitGuest = Depends(admit_guest)) -> GuestOut:
    try:
        admitted = await operation(AdmitGuestInput(address=client_address(request), now=utc_now()))
    except SelfStudyError as error:
        _refuse(error)
    return GuestOut(guest_token=admitted.token)


@router.get("/sessions", response_model=list[SessionSummaryOut])
async def my_sessions(
    guest: str = Depends(require_guest), operation: ListGuestSessions = Depends(list_guest_sessions)
) -> list[SessionSummaryOut]:
    return [SessionSummaryOut.model_validate(asdict(row)) for row in await operation(guest)]


@router.post("/sessions", response_model=SessionOut, status_code=201)
async def new_session(
    body: StartSessionIn,
    guest: str = Depends(require_guest),
    operation: StartSession = Depends(start_session),
) -> SessionOut:
    try:
        view = await operation(
            StartSessionInput(
                guest_id=guest,
                plan_version_id=body.plan_version_id,
                now=utc_now(),
            )
        )
    except SelfStudyError as error:
        _refuse(error)
    return _session_out(view)


@router.get("/sessions/{session_id}", response_model=SessionOut)
async def one_session(
    session_id: str,
    guest: str = Depends(require_guest),
    operation: ReadSession = Depends(read_session),
) -> SessionOut:
    try:
        view = await operation(GuestSession(guest_id=guest, session_id=session_id))
    except SelfStudyError as error:
        _refuse(error)
    return _session_out(view)


@router.post("/sessions/{session_id}/answers", response_model=SessionOut)
async def answer_check(
    session_id: str,
    body: AnswersIn,
    guest: str = Depends(require_guest),
    operation: SubmitAnswers = Depends(submit_answers),
) -> SessionOut:
    try:
        view = await operation(
            SubmitAnswersInput(
                guest_id=guest, session_id=session_id, answers=body.answers, now=utc_now()
            )
        )
    except SelfStudyError as error:
        _refuse(error)
    return _session_out(view)


@router.post("/sessions/{session_id}/reading", status_code=204)
async def reading(
    session_id: str,
    body: ReadingIn,
    guest: str = Depends(require_guest),
    operation: RecordReading = Depends(record_reading),
) -> None:
    try:
        await operation(
            RecordReadingInput(
                guest_id=guest, session_id=session_id, sections_read=body.sections_read
            )
        )
    except SelfStudyError as error:
        _refuse(error)


@router.post("/sessions/{session_id}/questions", response_model=TutorReplyOut)
async def ask(
    session_id: str,
    body: QuestionIn,
    guest: str = Depends(require_guest),
    operation: AskAboutNote = Depends(ask_about_note),
) -> TutorReplyOut:
    try:
        reply = await operation(
            AskAboutNoteInput(
                guest_id=guest,
                session_id=session_id,
                step_id=body.step_id,
                question=body.question,
                now=utc_now(),
            )
        )
    except SelfStudyError as error:
        _refuse(error)
    return TutorReplyOut(answer=reply.answer, refused=reply.refused)


@router.get("/overview", response_model=list[OverviewRowOut])
async def overview(
    _actor: Actor = Depends(requires(obj="self_study:*", act="read")),
    operation: SelfStudyOverview = Depends(self_study_overview),
) -> list[OverviewRowOut]:
    return [OverviewRowOut.model_validate(asdict(row)) for row in await operation()]
