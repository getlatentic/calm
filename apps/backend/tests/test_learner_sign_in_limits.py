"""Learner sign-in limits: tries are counted before they are checked, and a client that keeps
guessing is refused; a new password ends the sessions the old one opened.
"""

from __future__ import annotations

import threading
from datetime import timedelta

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.learners.domain import passwords
from app.domains.learners.infrastructure.sign_in_store import SqlAlchemyLearnerSignIns
from app.domains.users.models import SignInSession
from app.shared.time import utc_now
from tests.learner_sign_in_world import add_learner, bearer, sign_in_as, teacher_actor


@pytest.mark.asyncio
async def test_tries_are_counted_one_by_one_and_stop_counting_once_locked(
    learner_world,  # type: ignore[no-untyped-def]
    db: AsyncSession,
) -> None:
    http, _, places = learner_world
    card = (await add_learner(http, places)).json()
    store = SqlAlchemyLearnerSignIns(db)
    found = await store.sign_in_by_username(card["username"])
    assert found is not None

    now = utc_now()

    counts = [await store.count_attempt(found.user_id, now) for _ in range(3)]
    await store.lock(found.user_id, until=now + timedelta(minutes=5))
    while_locked = await store.count_attempt(found.user_id, now)
    after = await store.count_attempt(found.user_id, now + timedelta(minutes=6))

    assert counts == [1, 2, 3]
    assert while_locked is None
    assert after == 1, "locking starts the count again, and it ends with the lock"


@pytest.mark.asyncio
async def test_a_correct_password_starts_the_count_again(
    learner_world,  # type: ignore[no-untyped-def]
) -> None:
    http, caller, places = learner_world
    card = (await add_learner(http, places)).json()
    caller.actor = None

    for _ in range(4):
        assert (await sign_in_as(http, card["username"], "wrong")).status_code == 401
    assert (await sign_in_as(http, card["username"], card["password"])).status_code == 200
    again = [(await sign_in_as(http, card["username"], "wrong")).status_code for _ in range(4)]

    assert again == [401] * 4


@pytest.mark.asyncio
async def test_a_client_that_keeps_guessing_ids_is_refused_whatever_the_ids(
    learner_world,  # type: ignore[no-untyped-def]
) -> None:
    http, caller, places = learner_world
    card = (await add_learner(http, places)).json()
    caller.actor = None

    guesses = [(await sign_in_as(http, f"OBI-{n:04d}", "obi")).status_code for n in range(20)]
    refused = await sign_in_as(http, card["username"], card["password"])

    assert set(guesses) == {401}
    assert refused.status_code == 429


@pytest.mark.asyncio
async def test_a_password_check_runs_off_the_event_loop(
    learner_world,  # type: ignore[no-untyped-def]
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    http, caller, places = learner_world
    card = (await add_learner(http, places)).json()
    caller.actor = None
    threads: list[str] = []
    real = passwords.password_matches

    def recording(password: str, stored: str) -> bool:
        threads.append(threading.current_thread().name)
        return real(password, stored)

    monkeypatch.setattr(passwords, "password_matches", recording)

    await sign_in_as(http, card["username"], card["password"])

    assert threads and all(name.startswith("password-hash") for name in threads)


@pytest.mark.asyncio
async def test_a_new_password_ends_the_other_sessions_and_a_reset_ends_all(
    learner_world,  # type: ignore[no-untyped-def]
    db: AsyncSession,
) -> None:
    http, caller, places = learner_world
    card = (await add_learner(http, places)).json()
    caller.actor = None
    first = (await sign_in_as(http, card["username"], card["password"])).json()["session_token"]
    second = (await sign_in_as(http, card["username"], card["password"])).json()["session_token"]

    changed = await http.post(
        "/auth/learner/password",
        json={"current": card["password"], "new": "sunflower7"},
        headers=bearer(first),
    )
    kept = await http.get("/auth/me", headers=bearer(first))
    ended = await http.get("/auth/me", headers=bearer(second))

    assert changed.status_code == 204
    assert (kept.json()["role"], ended.json()["role"]) == ("student", "anonymous")

    caller.actor = teacher_actor(places["bisi"])
    await http.post(f"/learners/{card['learner_id']}/sign-in")
    caller.actor = None
    left = await db.scalar(select(func.count()).select_from(SignInSession))
    assert (await http.get("/auth/me", headers=bearer(first))).json()["role"] == "anonymous"
    assert left == 0
