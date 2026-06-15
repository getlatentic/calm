"""pytest configuration + shared fixtures.

Test-DB isolation
=================

Tests that touch SQLAlchemy use the ``db`` fixture (defined below). It:

- runs against a SEPARATE Postgres database (default
  ``plan_to_tutor_test``) — never the dev DB,
- has its schema applied via ``target_metadata.create_all()`` once per
  session (Postgres parity: same engine, same ORM definitions, no
  in-memory SQLite trickery),
- wraps every test in a SAVEPOINT that is rolled back when the test
  exits, so writes never leak between tests.

Tests that use fakes (the majority) don't request ``db`` and are
unaffected.

Configuration
-------------

The test DB URL is read from ``TEST_DATABASE_URL`` (defaults to
``postgresql+psycopg://plan_to_tutor:plan_to_tutor@localhost:5433/plan_to_tutor_test``).
Before importing any app module, this conftest also sets
``DATABASE_URL`` to the same value so any code that resolves the DSN at
import time (Celery worker boot, ``app.db.session.create_async_engine``)
gets the test DB rather than the dev DB. The dev ``.env`` is NOT
consulted because ``alembic/env.py`` and ``app/db/config.py`` both
respect external env vars first.

Schema-from-metadata vs Alembic
-------------------------------

The schema is applied via ``target_metadata.create_all()`` rather than
``alembic upgrade head`` because the migration chain has two known
fresh-deploy bugs surfaced while wiring this up:

1. ``alembic_version.version_num`` was auto-created as ``VARCHAR(32)``
   but several revision IDs exceed 32 chars. (Fixed in ``env.py`` —
   pre-create the table with ``VARCHAR(255)``.)
2. A P5.2 migration ``DROP CONSTRAINT lessons_workspace_id_fkey``
   references a constraint that no fresh-deploy ever creates. (NOT
   fixed in this commit — separate work item to unwind the migration
   chain so ``alembic upgrade head`` succeeds against a fresh DB.)

``create_all()`` against the live ORM metadata is functionally
equivalent for tests (same tables, same columns, same types — including
the PG-native enums and FK constraints we care about), and side-steps
the broken history. The ``alembic upgrade head`` path remains the
authoritative production path; tests are the documentation-by-example
for the schema, not its source of truth.

Per-test transaction pattern
----------------------------

The fixture pattern is the SQLAlchemy "join external transaction"
recipe: open a connection, begin an outer transaction, bind a session
to that connection, yield it to the test, then rollback the outer
transaction on teardown. Any ``session.commit()`` inside the test
commits a SAVEPOINT, not the outer transaction, so the rollback at
teardown still discards everything.

The first test to ask for ``db`` triggers schema setup once per session;
subsequent tests reuse the engine. Engine cleanup happens at session
end.
"""

from __future__ import annotations

import os
import sys
from collections.abc import AsyncGenerator
from pathlib import Path

import pytest_asyncio
from sqlalchemy.ext.asyncio import (
    AsyncConnection,
    AsyncEngine,
    AsyncSession,
    async_sessionmaker,
    create_async_engine,
)
from sqlalchemy.pool import NullPool

BASE_DIR = Path(__file__).resolve().parents[1]
if str(BASE_DIR) not in sys.path:
    sys.path.append(str(BASE_DIR))

# Force the app's DATABASE_URL to the test DB BEFORE any app import.
# Once ``app.db.session`` imports, it captures the URL — this is the only
# safe time to redirect it. Tests that don't touch the DB are unaffected.
TEST_DATABASE_URL = os.environ.get(
    "TEST_DATABASE_URL",
    "postgresql+psycopg://plan_to_tutor:plan_to_tutor@localhost:5432/plan_to_tutor_test",
)
os.environ["DATABASE_URL"] = TEST_DATABASE_URL

# Load the ORM model graph in the correct order BEFORE any test module imports the
# artefacts/experiments packages. Importing those packages "build-job first" trips a
# pre-existing experiments<->artefacts circular import; importing metadata first
# (which the running app also does, via celery_app) establishes the safe order.
import app.db.metadata  # noqa: E402,F401
from app.db.config import get_db_dialect, get_db_schema  # noqa: E402
from app.db.metadata import target_metadata  # noqa: E402


@pytest_asyncio.fixture(scope="session")
async def _test_engine() -> AsyncGenerator[AsyncEngine, None]:
    """One engine per test session, schema applied once.

    ``create_all`` is idempotent — re-running against an existing schema is
    a no-op — so successive ``pytest`` invocations against the same test
    DB pick up where they left off without a teardown step. Drop the
    ``plan_to_tutor_test`` DB manually when adding new ORM tables to
    force a fresh schema.
    """
    # Mirror prod/dev: on Postgres the app lives in a private schema (never
    # public) reached via search_path; on MySQL the dedicated database is the
    # namespace, so neither schema nor search_path applies.
    # NullPool: the engine is session-scoped but pytest-asyncio runs each test in
    # its own event loop. A pooled async connection is bound to the loop that
    # opened it, so reusing it from a later test's loop raises "Future attached to
    # a different loop" (psycopg tolerates it; aiomysql does not). NullPool opens a
    # fresh connection per ``connect()`` in the caller's current loop, sidestepping
    # cross-loop reuse on both backends.
    if get_db_dialect() == "postgresql":
        schema = get_db_schema()
        engine = create_async_engine(
            TEST_DATABASE_URL,
            connect_args={"options": f"-csearch_path={schema}"},
            poolclass=NullPool,
        )
        async with engine.begin() as conn:
            await conn.exec_driver_sql(f'CREATE SCHEMA IF NOT EXISTS "{schema}"')
            await conn.run_sync(target_metadata.create_all)
    else:
        engine = create_async_engine(TEST_DATABASE_URL, poolclass=NullPool)
        async with engine.begin() as conn:
            await conn.run_sync(target_metadata.create_all)
    yield engine
    await engine.dispose()


@pytest_asyncio.fixture
async def db(_test_engine: AsyncEngine) -> AsyncGenerator[AsyncSession, None]:
    """Per-test ``AsyncSession`` with automatic rollback.

    Uses SQLAlchemy's "join external transaction" pattern: a connection
    holds an outer transaction; the session runs inside it. Whatever the
    test does — ``add``, ``flush``, even ``commit`` — is discarded when
    the outer transaction rolls back on teardown.

    The session has the same config as the production session factory
    (``autoflush=False``, ``expire_on_commit=False``) so test-DB behaviour
    matches dev-DB behaviour at the session boundary.
    """
    connection: AsyncConnection = await _test_engine.connect()
    outer = await connection.begin()
    session_maker = async_sessionmaker(
        bind=connection,
        autoflush=False,
        expire_on_commit=False,
        class_=AsyncSession,
    )
    session = session_maker()
    try:
        yield session
    finally:
        await session.close()
        await outer.rollback()
        await connection.close()
