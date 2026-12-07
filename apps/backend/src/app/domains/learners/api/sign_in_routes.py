"""Learners sign in with their student ID; teachers of a class add learners and reset passwords."""

from __future__ import annotations

import time
import uuid
from typing import NoReturn

from fastapi import APIRouter, Depends, Header, HTTPException, Request
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.db.deps import get_db
from app.domains.learners.application import sign_in
from app.domains.learners.application.service import LearnerApplicationError
from app.domains.learners.domain.student_ids import starting_password, surname_of
from app.domains.learners.infrastructure.sign_in_store import SqlAlchemyLearnerSignIns
from app.domains.users.application.session_tokens import hash_token
from app.shared.auth import Actor, get_actor
from app.shared.client_address import client_address
from app.shared.failure_window import FailureWindow
from app.shared.roles import ROLE_STUDENT
from app.shared.schema_base import StrictRequest
from app.shared.time import utc_now

router = APIRouter(tags=["learners"])

_config = CONFIG.learner_sign_in
_FAILED_BY_ADDRESS = FailureWindow(
    limit=_config.address_max_failures,
    window_seconds=_config.address_window_minutes * 60,
    max_keys=_config.addresses_tracked,
)


def failures_by_address() -> FailureWindow:
    return _FAILED_BY_ADDRESS


class LearnerSignInRequest(StrictRequest):
    username: str = Field(min_length=1, max_length=32)
    password: str = Field(min_length=1, max_length=128)


class LearnerSignedIn(BaseModel):
    session_token: str
    must_change: bool


class PasswordChange(StrictRequest):
    current: str = Field(min_length=1, max_length=128)
    new: str = Field(min_length=1, max_length=128)


class NewLearner(StrictRequest):
    first_name: str = Field(min_length=1, max_length=60)
    surname: str = Field(min_length=1, max_length=60)


class SignInCardResponse(BaseModel):
    learner_id: str
    full_name: str
    #: The student ID the learner signs in with.
    username: str
    #: The starting password; the learner changes it at their first sign-in.
    password: str


class ClassSignIn(BaseModel):
    learner_id: str
    full_name: str
    username: str | None
    #: Still on the starting password (their surname); none without a sign-in.
    must_change: bool | None
    #: The starting password while the learner still has it, for their sign-in card.
    starting_password: str | None


def _store(db: AsyncSession = Depends(get_db)) -> SqlAlchemyLearnerSignIns:
    return SqlAlchemyLearnerSignIns(db)


def _signed_in(actor: Actor) -> uuid.UUID:
    if actor.teacher_id is None:
        raise HTTPException(403, "Sign in to do this.")
    return actor.teacher_id


def _token_hash(authorization: str | None) -> str | None:
    """The hash of the bearer token the request came with."""
    scheme, _, token = (authorization or "").partition(" ")
    return hash_token(token.strip()) if scheme.lower() == "bearer" and token.strip() else None


def _raise(error: LearnerApplicationError) -> NoReturn:
    raise HTTPException(error.status_code, error.detail) from error


def _card(card: sign_in.SignInCard) -> SignInCardResponse:
    return SignInCardResponse(
        learner_id=card.learner_id,
        full_name=card.full_name,
        username=card.username,
        password=card.password,
    )


@router.post("/auth/learner", response_model=LearnerSignedIn)
async def sign_in_learner(
    payload: LearnerSignInRequest,
    request: Request,
    store: SqlAlchemyLearnerSignIns = Depends(_store),
    failures: FailureWindow = Depends(failures_by_address),
) -> LearnerSignedIn:
    """Sign a learner in with their student ID and password; answers a session token."""
    address = client_address(request)
    if failures.blocked(address, time.monotonic()):
        raise HTTPException(429, "Too many wrong tries from here. Try again later.")
    try:
        found = await sign_in.sign_in(
            store, username=payload.username, password=payload.password, now=utc_now()
        )
    except LearnerApplicationError as error:
        if error.status_code == 401:
            failures.record(address, time.monotonic())
        _raise(error)
    return LearnerSignedIn(session_token=found.session_token, must_change=found.must_change)


@router.post("/auth/learner/password", status_code=204)
async def change_learner_password(
    payload: PasswordChange,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyLearnerSignIns = Depends(_store),
    authorization: str | None = Header(default=None),
) -> None:
    """The signed-in learner sets their own password; their other sessions end."""
    if actor.role != ROLE_STUDENT:
        raise HTTPException(403, "Only a learner changes a learner's password.")
    try:
        await sign_in.change_password(
            store,
            user_id=_signed_in(actor),
            current=payload.current,
            new=payload.new,
            now=utc_now(),
            keeping=_token_hash(authorization),
        )
    except LearnerApplicationError as error:
        _raise(error)


@router.post("/classes/{class_id}/learners", response_model=SignInCardResponse, status_code=201)
async def add_learner(
    class_id: uuid.UUID,
    payload: NewLearner,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyLearnerSignIns = Depends(_store),
) -> SignInCardResponse:
    """A teacher of the class adds a learner; answers their sign-in card."""
    try:
        card = await sign_in.add_learner(
            store,
            store,
            caller=_signed_in(actor),
            class_id=class_id,
            first_name=payload.first_name,
            surname=payload.surname,
            now=utc_now(),
        )
    except LearnerApplicationError as error:
        _raise(error)
    return _card(card)


@router.get("/classes/{class_id}/sign-ins", response_model=list[ClassSignIn])
async def class_sign_ins(
    class_id: uuid.UUID,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyLearnerSignIns = Depends(_store),
) -> list[ClassSignIn]:
    """The class's learners and their student IDs, for a teacher of the class."""
    try:
        found = await sign_in.class_sign_ins(store, caller=_signed_in(actor), class_id=class_id)
    except LearnerApplicationError as error:
        _raise(error)
    return [
        ClassSignIn(
            learner_id=row.learner_id,
            full_name=row.full_name,
            username=row.username,
            must_change=row.must_change,
            starting_password=(
                starting_password(surname_of(row.full_name)) if row.must_change else None
            ),
        )
        for row in found
    ]


@router.post("/learners/{learner_id}/sign-in", response_model=SignInCardResponse)
async def reset_learner_sign_in(
    learner_id: str,
    actor: Actor = Depends(get_actor),
    store: SqlAlchemyLearnerSignIns = Depends(_store),
) -> SignInCardResponse:
    """Put a learner's password back to their surname, or give them a sign-in."""
    try:
        card = await sign_in.reset_sign_in(
            store, store, caller=_signed_in(actor), learner_id=learner_id, now=utc_now()
        )
    except LearnerApplicationError as error:
        _raise(error)
    return _card(card)
