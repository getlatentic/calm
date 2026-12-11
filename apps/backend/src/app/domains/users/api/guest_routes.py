"""The guest link: open a teacher's class without signing up, and count each guest's model work."""

from __future__ import annotations

import logging
import os
from collections.abc import AsyncIterator
from urllib.parse import urlsplit

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.cors import allowed_origin
from app.db.deps import get_db
from app.domains.school.application.class_setup import first_class_choice
from app.domains.school.application.class_setup_ports import ClassSetupStore
from app.domains.teaching.application.sequence_service import (
    TeachingSequenceApplicationError,
    TeachingSequenceApplicationService,
)
from app.domains.teaching.schemas import TermClassSubjectResponse
from app.domains.users.api.sign_in_routes import class_setup, sign_in_accounts
from app.domains.users.application.guest_handover import new_claim
from app.domains.users.application.guest_teachers import (
    GuestLimitError,
    count_guest_ask,
    give_back_ask,
    open_guest_session,
)
from app.domains.users.application.sign_in_accounts import SignInAccounts
from app.domains.users.infrastructure.guest_handover_store import SqlAlchemyGuestHandover
from app.domains.users.infrastructure.guest_store import SqlAlchemyGuestStore
from app.domains.users.infrastructure.turnstile import (
    TurnstileNotSetUpError,
    TurnstileRefusedError,
    TurnstileUnavailableError,
    verify_person,
)
from app.shared.auth import Actor, get_actor
from app.shared.client_address import client_address
from app.shared.time import utc_now

log = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])

#: The Turnstile action the /teach page's widget names, so a token solved elsewhere is refused.
GUEST_ACTION = "guest_teacher"


class GuestTeacherRequest(BaseModel):
    #: The single-use token the Turnstile widget gave the page.
    turnstile_token: str = Field(min_length=1, max_length=2048)


class GuestSessionResponse(BaseModel):
    #: Shown once: only its hash is kept.
    session_token: str


class GuestClassResponse(BaseModel):
    """The class every guest is given, named as its Home names it, with its scheme of work."""

    class_name: str
    subject_name: str
    term: str
    scheme: TermClassSubjectResponse


def _too_many(error: GuestLimitError) -> HTTPException:
    return HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, error.detail)


def _page_host(request: Request) -> str:
    """The host of the CALM page that asked, which the Turnstile token must be solved on."""
    allowed = os.environ.get("CORS_ALLOWED_ORIGINS", "")
    origin = allowed_origin(request.headers.get("origin"), allowed)
    host = urlsplit(origin).hostname if origin else None
    if not host:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Open a guest class from the CALM website.")
    return host


async def _confirm_person(request: Request, token: str) -> None:
    try:
        await verify_person(
            token,
            action=GUEST_ACTION,
            hostname=_page_host(request),
            address=client_address(request),
        )
    except TurnstileNotSetUpError as error:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Guest classes are off."
        ) from error
    except TurnstileUnavailableError as error:
        log.warning("Turnstile did not answer: %s", error)
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "The check did not finish. Try again."
        ) from error
    except TurnstileRefusedError as error:
        log.info("Turnstile refused a guest class: %s", error)
        raise HTTPException(
            status.HTTP_403_FORBIDDEN, "The check did not pass. Reload the page and try again."
        ) from error


@router.get("/guest-teacher/class", response_model=GuestClassResponse)
async def guest_class(
    db: AsyncSession = Depends(get_db),
    classes: ClassSetupStore = Depends(class_setup),
) -> GuestClassResponse:
    """The class a guest will be given, from the template, so /teach shows it before it is made."""
    choice = await first_class_choice(classes, utc_now().date())
    if choice is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "There is no guest class to show.")
    try:
        scheme = await TeachingSequenceApplicationService().get_template_term_class_subject(
            db=db, course_id=choice.curriculum.course_id, term=choice.term
        )
    except TeachingSequenceApplicationError as error:
        raise HTTPException(error.status_code, "There is no guest class to show.") from error
    return GuestClassResponse(
        class_name=choice.curriculum.grade,
        subject_name=choice.curriculum.subject,
        term=choice.term,
        scheme=scheme,
    )


@router.post("/guest-teacher", response_model=GuestSessionResponse, status_code=201)
async def open_guest_teacher(
    body: GuestTeacherRequest,
    request: Request,
    db: AsyncSession = Depends(get_db),
    accounts: SignInAccounts = Depends(sign_in_accounts),
    classes: ClassSetupStore = Depends(class_setup),
) -> GuestSessionResponse:
    """A new guest teacher with a class of their own, signed in until ``idle_days`` unused.

    Turnstile must show a person asked, before anything is counted or made.
    """
    await _confirm_person(request, body.turnstile_token)
    try:
        opened = await open_guest_session(
            db,
            SqlAlchemyGuestStore(db),
            accounts,
            classes,
            address=client_address(request),
            now=utc_now(),
        )
    except GuestLimitError as error:
        raise _too_many(error) from error
    return GuestSessionResponse(session_token=opened.session_token)


async def counts_as_guest_ask(
    actor: Actor = Depends(get_actor), db: AsyncSession = Depends(get_db)
) -> AsyncIterator[None]:
    """On a route that starts model work: a guest's request counts against their allowance.

    The ask is counted before the route runs, so a guest past the allowance starts nothing, and
    given back when the route refuses the request, so only accepted work is counted.
    """
    if not actor.is_guest:
        yield
        return
    if actor.teacher_id is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "This guest class has ended.")
    guests = SqlAlchemyGuestStore(db)
    try:
        ask = await count_guest_ask(guests, user_id=actor.teacher_id, now=utc_now())
    except GuestLimitError as error:
        raise _too_many(error) from error
    try:
        yield
    except Exception:
        await give_back_ask(guests, ask)
        raise


class GuestClaimResponse(BaseModel):
    guest_claim: str


@router.post("/guest-teacher/claim", response_model=GuestClaimResponse)
async def claim_guest_work(
    actor: Actor = Depends(get_actor), db: AsyncSession = Depends(get_db)
) -> GuestClaimResponse:
    """A one-time claim a guest sends with their Google sign-in, so their work goes with them."""
    if not actor.is_guest or actor.teacher_id is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Only a guest has work to keep.")
    claim = await new_claim(SqlAlchemyGuestHandover(db), actor.teacher_id, utc_now())
    if claim is None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "This guest class has ended.")
    await db.commit()
    return GuestClaimResponse(guest_claim=claim)


async def refuses_guests(actor: Actor = Depends(get_actor)) -> None:
    """On a route a guest may not use, such as one that sends email."""
    if actor.is_guest:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Sign in with Google to do this.")
