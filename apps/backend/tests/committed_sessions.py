"""Sessions that commit for real, each on a connection of its own, as the app's are.

The default ``db`` fixture runs a test on one connection inside an outer transaction, and every
``commit()`` there is a SAVEPOINT. A test needs ``session_factory`` instead when its callers must
not share one connection: concurrent writers that should contend for row locks and unique keys,
or a caller the test cancels mid-query, which leaves its connection invalid. On one shared
connection that would end the test's own transaction too; here it ends only that caller's session.

The writes really commit, so every ORM table is emptied before and after the test. The test
database is this pytest session's own (``session_database``), never the dev database.
"""

from __future__ import annotations

from collections.abc import AsyncGenerator

import pytest_asyncio
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from app.db.metadata import target_metadata


async def _truncate_all(engine: AsyncEngine) -> None:
    """Empty every ORM table, with foreign-key checks off so the order does not matter.

    Tables outside the ORM metadata (``casbin_rule``, ``alembic_version``) are left alone.
    ``TRUNCATE`` commits implicitly in MySQL.
    """
    async with engine.connect() as conn:
        await conn.exec_driver_sql("SET FOREIGN_KEY_CHECKS=0")
        for table in reversed(target_metadata.sorted_tables):
            await conn.exec_driver_sql(f"TRUNCATE TABLE `{table.name}`")
        await conn.exec_driver_sql("SET FOREIGN_KEY_CHECKS=1")
        await conn.commit()


@pytest_asyncio.fixture
async def session_factory(
    _test_engine: AsyncEngine,
) -> AsyncGenerator[async_sessionmaker[AsyncSession], None]:
    """Independent, really-committing sessions: give each caller or task its own.

    The test engine pools nothing, so each session's connection closes on the event loop that
    opened it. The session settings match the app's (``autoflush=False``,
    ``expire_on_commit=False``).
    """
    maker = async_sessionmaker(
        bind=_test_engine,
        autoflush=False,
        expire_on_commit=False,
        class_=AsyncSession,
    )
    await _truncate_all(_test_engine)
    try:
        yield maker
    finally:
        await _truncate_all(_test_engine)
