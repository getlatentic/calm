"""Fixtures for DB-backed concurrency tests.

Why these need their own harness
================================

The default ``db`` fixture (``tests/conftest.py``) wraps each test in a single
connection + outer transaction that is rolled back on teardown — every
``commit()`` inside the test is only a SAVEPOINT. That is ideal for isolation
but useless for concurrency: two "concurrent" operations sharing that one
connection are serialized by the connection itself and never actually contend
for an InnoDB row lock or trip a unique constraint *across transactions*.

These tests need the opposite — several INDEPENDENT sessions, each on its own
connection, each committing for real — so the database's locks and constraints
are what arbitrate the race (exactly as in production under concurrent
requests). ``session_factory`` (``tests/committed_sessions.py``) provides that.
"""

from __future__ import annotations

import asyncio
from collections import namedtuple
from collections.abc import Awaitable, Callable

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

# The outcome of a race: the operations that returned (wins), the ones that
# raised the EXPECTED conflict (conflicts), and any UNEXPECTED exceptions
# (others — must always be empty: a lost race must never surface as a 500).
RaceOutcome = namedtuple("RaceOutcome", "wins conflicts others")


@pytest.fixture
def run_race(
    session_factory: async_sessionmaker[AsyncSession],
) -> Callable[..., Awaitable[RaceOutcome]]:
    """Fire ``op`` from ``n`` independent sessions at once; classify the outcome.

    ``op(session, i)`` runs the contended operation on its own fresh session
    (index ``i`` lets callers vary non-keyed fields, e.g. distinct emails so the
    race is on the intended unique key). ``is_conflict(exc)`` decides whether a
    raised exception is the EXPECTED lost-race signal (the domain's 409) versus
    an unexpected failure. Returns a :class:`RaceOutcome`; assert
    ``outcome.others == []`` to prove no race ever became a 500.
    """

    async def _run(
        op: Callable[[AsyncSession, int], Awaitable[object]],
        is_conflict: Callable[[BaseException], bool],
        *,
        n: int = 10,
    ) -> RaceOutcome:
        async def one(i: int) -> object:
            async with session_factory() as session:
                return await op(session, i)

        results = await asyncio.gather(*(one(i) for i in range(n)), return_exceptions=True)
        wins = [r for r in results if not isinstance(r, BaseException)]
        conflicts = [r for r in results if isinstance(r, BaseException) and is_conflict(r)]
        others = [r for r in results if isinstance(r, BaseException) and not is_conflict(r)]
        return RaceOutcome(wins=wins, conflicts=conflicts, others=others)

    return _run


@pytest.fixture
def count_rows(
    session_factory: async_sessionmaker[AsyncSession],
) -> Callable[..., Awaitable[int]]:
    """Count rows of ``model`` matching equality ``filters`` on a fresh session.

    Used after a race to assert exactly one row materialized — the duplicate-free
    invariant the unique constraints exist to guarantee.
    """

    async def _count(model: type, **filters: object) -> int:
        async with session_factory() as session:
            stmt = select(func.count()).select_from(model)
            for column, value in filters.items():
                stmt = stmt.where(getattr(model, column) == value)
            return (await session.execute(stmt)).scalar_one()

    return _count
