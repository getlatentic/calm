"""The app's database pools close their connections on the server as the app stops."""

from __future__ import annotations

import asyncio

import pytest
from sqlalchemy import bindparam, text

from app.db.session import AsyncSessionLocal, SessionLocal, close_engines

pytestmark = pytest.mark.asyncio

_THIS_CONNECTION = text("SELECT CONNECTION_ID()")
_STILL_OPEN = text(
    "SELECT COUNT(*) FROM information_schema.processlist WHERE id IN :ids"
).bindparams(bindparam("ids", expanding=True))


async def _open_ids(session_factory, ids: list[int]) -> int:
    async with session_factory() as session:
        result = await session.execute(_STILL_OPEN, {"ids": ids})
        return int(result.scalar_one())


async def test_closing_the_engines_ends_every_pooled_connection_on_the_server(
    session_factory,
) -> None:
    async with AsyncSessionLocal() as session:
        pooled_async = int((await session.execute(_THIS_CONNECTION)).scalar_one())
    with SessionLocal() as session:
        pooled_sync = int(session.execute(_THIS_CONNECTION).scalar_one())
    ids = [pooled_async, pooled_sync]
    assert await _open_ids(session_factory, ids) == 2

    await close_engines()

    for _ in range(50):  # the server drops a connection's thread just after its QUIT
        if await _open_ids(session_factory, ids) == 0:
            return
        await asyncio.sleep(0.02)
    pytest.fail("a pooled connection is still open on the server")
