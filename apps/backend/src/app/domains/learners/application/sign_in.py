"""A learner signs in with their student ID and a password of their own.

A teacher of the class adds the learner; the learner gets a student ID and starts with their
surname as the password, which they change at their first sign-in. A teacher of the class
resets a forgotten password back to the surname. Wrong passwords in a row lock the sign-in
for a while.
"""

from __future__ import annotations

import secrets
import uuid
from dataclasses import dataclass
from datetime import datetime, timedelta
from functools import cache

from app.config import CONFIG
from app.domains.learners.application.service import LearnerApplicationError
from app.domains.learners.application.sign_in_ports import (
    ClassLearner,
    LearnerRecord,
    LearnerRoster,
    SignInStore,
)
from app.domains.learners.domain.passwords import (
    hash_password,
    hash_password_off_loop,
    password_matches_off_loop,
)
from app.domains.learners.domain.student_ids import new_student_id, starting_password, surname_of

_ID_ATTEMPTS = 20


@cache
def _unknown_hash() -> str:
    """A hash to check an unknown student ID against, so it takes as long as a known one."""
    return hash_password(secrets.token_urlsafe(16))


def _lock_message(locked_until: datetime, now: datetime) -> str:
    minutes = max(1, int((locked_until - now).total_seconds() // 60) + 1)
    return f"Too many tries. Try again in {minutes} minutes."


_WRONG = "That student ID and password do not match."


@dataclass(frozen=True)
class SignInCard:
    """What a teacher hands the learner: their student ID and starting password."""

    learner_id: str
    full_name: str
    username: str
    password: str


@dataclass(frozen=True)
class SignedIn:
    session_token: str
    #: The password is the starting one; it is changed before anything else.
    must_change: bool


async def _may_manage(roster: LearnerRoster, caller: uuid.UUID, class_id: uuid.UUID) -> None:
    if not await roster.may_manage_class(caller, class_id):
        raise LearnerApplicationError(403, "only a teacher of the class does this")


async def _unused_id(store: SignInStore, surname: str) -> str:
    for _ in range(_ID_ATTEMPTS):
        username = new_student_id(surname)
        if not await store.username_taken(username):
            return username
    raise LearnerApplicationError(503, "no free student ID; try again")


async def _card(store: SignInStore, learner: LearnerRecord, now: datetime) -> SignInCard:
    """Give the learner a sign-in, or put theirs back to the starting password."""
    password = starting_password(surname_of(learner.full_name))
    password_hash = await hash_password_off_loop(password)
    found = await store.sign_in_of(learner.user_id) if learner.user_id else None
    if found is None:
        username = await _unused_id(store, surname_of(learner.full_name))
        await store.create_sign_in(
            learner=learner, username=username, password_hash=password_hash, now=now
        )
    else:
        username = found.username
        await store.set_password(
            found.user_id, password_hash=password_hash, must_change=True, now=now
        )
        await store.end_sessions(found.user_id)
    return SignInCard(learner.learner_id, learner.full_name, username, password)


async def add_learner(
    roster: LearnerRoster,
    store: SignInStore,
    *,
    caller: uuid.UUID,
    class_id: uuid.UUID,
    first_name: str,
    surname: str,
    now: datetime,
) -> SignInCard:
    """Add a learner to the class with their sign-in; answers the card to hand them."""
    await _may_manage(roster, caller, class_id)
    first, last = " ".join(first_name.split()), " ".join(surname.split())
    if not first or not last:
        raise LearnerApplicationError(422, "give the learner's first name and surname")
    grade = await roster.class_grade(class_id)
    if grade is None:
        raise LearnerApplicationError(404, "there is no such class")
    learner = await roster.add_learner(class_id=class_id, full_name=f"{first} {last}", grade=grade)
    card = await _card(store, learner, now)
    await store.commit()
    await store.grant_student_role(await _user_of(roster, learner.learner_id))
    return card


async def reset_sign_in(
    roster: LearnerRoster,
    store: SignInStore,
    *,
    caller: uuid.UUID,
    learner_id: str,
    now: datetime,
) -> SignInCard:
    """Put the learner's password back to their surname, or give them a sign-in."""
    learner = await roster.learner(learner_id)
    if learner is None or learner.class_id is None:
        raise LearnerApplicationError(404, "there is no such learner in a class")
    await _may_manage(roster, caller, learner.class_id)
    had_one = learner.user_id is not None
    card = await _card(store, learner, now)
    await store.commit()
    if not had_one:
        await store.grant_student_role(await _user_of(roster, learner_id))
    return card


async def _user_of(roster: LearnerRoster, learner_id: str) -> uuid.UUID:
    learner = await roster.learner(learner_id)
    if learner is None or learner.user_id is None:
        raise LookupError(f"learner {learner_id} has no login")
    return learner.user_id


async def class_sign_ins(
    roster: LearnerRoster, *, caller: uuid.UUID, class_id: uuid.UUID
) -> list[ClassLearner]:
    """The class's learners with their student IDs, for a teacher of the class."""
    await _may_manage(roster, caller, class_id)
    return await roster.class_learners(class_id)


async def sign_in(store: SignInStore, *, username: str, password: str, now: datetime) -> SignedIn:
    """Open a session for the right password.

    Every try is counted before the password is checked, so tries made at the same moment
    cannot get more checks than the limit allows.
    """
    found = await store.sign_in_by_username(username.strip().upper())
    if found is None:
        await password_matches_off_loop(password, _unknown_hash())
        raise LearnerApplicationError(401, _WRONG)
    config = CONFIG.learner_sign_in
    attempts = await store.count_attempt(found.user_id, now)
    if attempts is None:
        raise LearnerApplicationError(429, _lock_message(found.locked_until or now, now))
    if attempts > config.max_failures:
        until = now + timedelta(minutes=config.lock_minutes)
        await store.lock(found.user_id, until=until)
        await store.commit()
        raise LearnerApplicationError(429, _lock_message(until, now))
    await store.commit()
    if not await password_matches_off_loop(password, found.password_hash):
        raise LearnerApplicationError(401, _WRONG)
    token = await store.open_session(found.user_id, now)
    await store.clear_attempts(found.user_id)
    await store.commit()
    return SignedIn(token, found.must_change)


async def change_password(
    store: SignInStore,
    *,
    user_id: uuid.UUID,
    current: str,
    new: str,
    now: datetime,
    keeping: str | None = None,
) -> None:
    """The learner sets their own password; the starting one cannot be kept.

    Their other sessions end; the one whose token hash is ``keeping`` goes on.
    """
    found = await store.sign_in_of(user_id)
    if found is None:
        raise LearnerApplicationError(404, "you have no learner sign-in")
    if not await password_matches_off_loop(current, found.password_hash):
        raise LearnerApplicationError(422, "your current password is not right")
    minimum = CONFIG.learner_sign_in.min_password_length
    if len(new) < minimum:
        raise LearnerApplicationError(422, f"use at least {minimum} characters")
    if new == current or new.strip().upper() == found.username:
        raise LearnerApplicationError(422, "choose a password other than this one")
    await store.set_password(
        user_id, password_hash=await hash_password_off_loop(new), must_change=False, now=now
    )
    await store.end_sessions(user_id, keeping=keeping)
    await store.commit()
