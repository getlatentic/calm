"""The guest link: open a teacher's class without signing up, and count each guest's model work."""

from __future__ import annotations

from fastapi import APIRouter, Depends, HTTPException, Request, status
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.school.application.class_setup_ports import ClassSetupStore
from app.domains.users.api.sign_in_routes import class_setup, sign_in_accounts
from app.domains.users.application.guest_teachers import (
    GuestLimitError,
    count_guest_ask,
    open_guest_session,
)
from app.domains.users.application.sign_in_accounts import SignInAccounts
from app.domains.users.infrastructure.guest_store import SqlAlchemyGuestStore
from app.shared.auth import Actor, get_actor
from app.shared.client_address import client_address
from app.shared.time import utc_now

router = APIRouter(prefix="/auth", tags=["auth"])


class GuestSessionResponse(BaseModel):
    #: Shown once: only its hash is kept.
    session_token: str


def _too_many(error: GuestLimitError) -> HTTPException:
    return HTTPException(status.HTTP_429_TOO_MANY_REQUESTS, error.detail)


@router.post("/guest-teacher", response_model=GuestSessionResponse, status_code=201)
async def open_guest_teacher(
    request: Request,
    db: AsyncSession = Depends(get_db),
    accounts: SignInAccounts = Depends(sign_in_accounts),
    classes: ClassSetupStore = Depends(class_setup),
) -> GuestSessionResponse:
    """A new guest teacher with a class of their own, signed in for a day."""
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
) -> None:
    """On a route that starts model work: a guest's request counts against their allowance."""
    if not actor.is_guest:
        return
    if actor.teacher_id is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "This guest class has ended.")
    try:
        await count_guest_ask(SqlAlchemyGuestStore(db), user_id=actor.teacher_id, now=utc_now())
    except GuestLimitError as error:
        raise _too_many(error) from error


async def refuses_guests(actor: Actor = Depends(get_actor)) -> None:
    """On a route a guest may not use, such as one that sends email."""
    if actor.is_guest:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Sign in with Google to do this.")
