"""Guest limits hold when requests arrive at once: each is counted after the one before commits."""

from __future__ import annotations

import uuid
from collections.abc import Awaitable, Callable

import pytest
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.config import CONFIG, GuestTeacherConfig
from app.domains.school.infrastructure.class_setup_store import SqlAlchemyClassSetup
from app.domains.users.application import guest_teachers, new_teacher
from app.domains.users.application.guest_teachers import (
    GuestLimitError,
    count_guest_ask,
    open_guest_session,
)
from app.domains.users.infrastructure.guest_store import SqlAlchemyGuestStore
from app.domains.users.infrastructure.sign_in_store import SqlAlchemySignInAccounts
from app.domains.users.models import GuestAsk, GuestTeacher
from app.shared.time import utc_now
from tests.concurrency.conftest import RaceOutcome

ADDRESS = "203.0.113.9"


@pytest.fixture(autouse=True)
def _no_role_grants(monkeypatch: pytest.MonkeyPatch) -> None:
    async def grant(*, user_id: uuid.UUID, user_role: str) -> None:
        return None

    monkeypatch.setattr(new_teacher, "grant_role_to_user", grant)


def _limits(monkeypatch: pytest.MonkeyPatch, **limits: int) -> None:
    changed = GuestTeacherConfig(**limits)
    monkeypatch.setattr(
        guest_teachers, "CONFIG", CONFIG.model_copy(update={"guest_teachers": changed})
    )


def _is_limit(error: BaseException) -> bool:
    return isinstance(error, GuestLimitError)


async def _open(session: AsyncSession, _: int) -> uuid.UUID:

    opened = await open_guest_session(
        session,
        SqlAlchemyGuestStore(session),
        SqlAlchemySignInAccounts(session),
        SqlAlchemyClassSetup(session),
        address=ADDRESS,
        now=utc_now(),
    )
    return opened.user_id


def _ask(user_ids: list[uuid.UUID]) -> Callable[[AsyncSession, int], Awaitable[None]]:
    async def ask(session: AsyncSession, i: int) -> None:
        await count_guest_ask(
            SqlAlchemyGuestStore(session), user_id=user_ids[i % len(user_ids)], now=utc_now()
        )

    return ask


@pytest.mark.asyncio
async def test_guests_opened_at_once_from_one_address_stop_at_the_hour_s_limit(
    monkeypatch: pytest.MonkeyPatch,
    run_race: Callable[..., Awaitable[RaceOutcome]],
    count_rows: Callable[..., Awaitable[int]],
) -> None:
    _limits(monkeypatch, per_address_per_hour=2)

    outcome = await run_race(_open, _is_limit, n=6)

    assert outcome.others == []
    assert (len(outcome.wins), len(outcome.conflicts)) == (2, 4)
    assert await count_rows(GuestTeacher) == 2


@pytest.mark.asyncio
async def test_asks_sent_at_once_stop_at_the_guest_s_and_the_day_s_allowance(
    monkeypatch: pytest.MonkeyPatch,
    session_factory: async_sessionmaker[AsyncSession],
    run_race: Callable[..., Awaitable[RaceOutcome]],
    count_rows: Callable[..., Awaitable[int]],
) -> None:
    _limits(monkeypatch, per_address_per_hour=5, asks_per_day=3, asks_per_day_total=5)
    guests = []
    for i in range(3):
        async with session_factory() as session:
            guests.append(await _open(session, i))

    outcome = await run_race(_ask(guests), _is_limit, n=12)

    assert outcome.others == []
    assert len(outcome.wins) == 5
    assert await count_rows(GuestAsk) == 5
    for guest in guests:
        assert await count_rows(GuestAsk, user_id=guest) <= 3
