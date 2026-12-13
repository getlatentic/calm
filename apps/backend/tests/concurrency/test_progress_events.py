"""Live progress crosses from a job's process to the API through one table.

Against the real database: the publisher writes on its own connection, as a job's process
does, and a watcher reads what is new on its channel.
"""

from __future__ import annotations

import threading
import time
from datetime import timedelta

import anyio.from_thread
import pytest
from fastapi.testclient import TestClient
from sqlalchemy import func, select, update

from app.db.session import close_engines
from app.domains.experiments.api.progress_stream import FEEDS
from app.infra import progress
from app.infra.progress import ProgressEvent
from app.main import app
from app.shared.time import utc_now


@pytest.mark.asyncio
async def test_a_watcher_sees_only_what_is_reported_after_it_connects(session_factory) -> None:
    progress.publish("synthetic:EXP-1", {"phase": "before"})
    async with session_factory() as session:
        seen = await progress.latest(session, "synthetic:EXP-1")

    progress.publish("synthetic:EXP-1", {"phase": "rating", "done": 1})
    progress.publish("synthetic:EXP-2", {"phase": "elsewhere"})
    progress.publish("synthetic:EXP-1", {"phase": "rating", "done": 2})

    async with session_factory() as session:
        events = await progress.after(session, "synthetic:EXP-1", seen, 10)
    assert [payload for _id, payload in events] == [
        {"phase": "rating", "done": 1},
        {"phase": "rating", "done": 2},
    ]


def test_reports_on_one_channel_take_turns(session_factory) -> None:
    """While one report holds the channel, the next waits, so ids become visible in order."""
    del session_factory  # the fixture empties the tables around the test
    lock = progress.channel_lock_name(progress.sync_engine.url.database or "", "synthetic:EXP-1")
    with progress.sync_engine.connect() as holder:
        assert holder.scalar(select(func.get_lock(lock, 0))) == 1
        report = threading.Thread(
            target=progress.publish, args=("synthetic:EXP-1", {"phase": "waited"})
        )
        report.start()
        report.join(timeout=0.3)
        assert report.is_alive(), "the report waits for the channel"
        holder.scalar(select(func.release_lock(lock)))
    report.join(timeout=10)

    with progress.sync_engine.connect() as reader:
        assert reader.scalar(select(func.count()).select_from(ProgressEvent)) == 1


@pytest.mark.asyncio
async def test_one_read_returns_at_most_its_limit_oldest_first(session_factory) -> None:
    for done in range(5):
        progress.publish("synthetic:EXP-1", {"done": done})

    async with session_factory() as session:
        first = await progress.after(session, "synthetic:EXP-1", 0, 3)
        rest = await progress.after(session, "synthetic:EXP-1", first[-1][0], 3)

    assert [payload["done"] for _id, payload in first + rest] == [0, 1, 2, 3, 4]
    assert len(first) == 3


@pytest.mark.asyncio
async def test_events_older_than_a_day_are_forgotten(session_factory, count_rows) -> None:
    progress.publish("synthetic:EXP-1", {"phase": "old"})
    async with session_factory() as session:
        await session.execute(
            update(ProgressEvent).values(created_at=utc_now() - timedelta(days=2))
        )
        await session.commit()
    progress.publish("synthetic:EXP-1", {"phase": "new"})

    async with session_factory() as session:
        assert await progress.forget_old(session) == 1

    assert await count_rows(ProgressEvent) == 1


@pytest.mark.asyncio
async def test_one_cleanup_deletes_at_most_a_batch(
    session_factory, count_rows, monkeypatch
) -> None:
    monkeypatch.setattr(progress, "FORGET_AT_MOST", 2)
    for phase in range(3):
        progress.publish("synthetic:EXP-1", {"phase": phase})
    async with session_factory() as session:
        await session.execute(
            update(ProgressEvent).values(created_at=utc_now() - timedelta(days=2))
        )
        await session.commit()

    async with session_factory() as session:
        assert await progress.forget_old(session) == 2
    async with session_factory() as session:
        assert await progress.forget_old(session) == 1

    assert await count_rows(ProgressEvent) == 0


@pytest.mark.asyncio
async def test_a_lost_progress_event_never_fails_the_work(monkeypatch) -> None:
    def _down(*_args, **_kwargs):  # type: ignore[no-untyped-def]
        raise ConnectionError("database away")

    monkeypatch.setattr(progress.sync_engine, "connect", _down)

    progress.publish("synthetic:EXP-1", {"phase": "rating"})


def _until_the_relay_has_its_place() -> None:
    """Wait for the relay to read where the channel stood when it connected."""
    deadline = time.monotonic() + 10
    while time.monotonic() < deadline:
        channel = FEEDS._channels.get("synthetic:EXP-1")
        if channel is not None and any(w.seen is not None for w in list(channel.watches)):
            return
        time.sleep(0.01)
    raise AssertionError("the relay never placed itself")


def test_the_experiment_websocket_relays_what_a_job_reports(session_factory) -> None:
    """The route a researcher's page opens, on the app's own pooled engine."""
    del session_factory  # the fixture empties the tables around the test
    client = TestClient(app)
    # The app runs on the portal's loop. Holding it for the whole test lets the pools close on
    # it, as the app's lifespan closes them, before the loop goes. ``with TestClient(app)``
    # would hold it too, but also runs the lifespan, which starts the job runner.
    with anyio.from_thread.start_blocking_portal() as portal:
        client.portal = portal
        try:
            with client.websocket_connect("/experiments/EXP-1/synthetic/ws") as socket:
                _until_the_relay_has_its_place()
                progress.publish(
                    "synthetic:EXP-1", {"flow": "generation", "type": "condition_done"}
                )

                assert socket.receive_json() == {"flow": "generation", "type": "condition_done"}
        finally:
            portal.call(close_engines)


class _LockingConnection:
    """Takes the named lock, then fails to release it."""

    def __init__(self) -> None:
        self.invalidated = False
        self.calls = 0

    def scalar(self, _statement: object) -> int:
        self.calls += 1
        if self.calls == 1:
            return 1
        raise ConnectionError("lost while releasing")

    def invalidate(self) -> None:
        self.invalidated = True


def test_a_connection_whose_lock_release_fails_is_not_pooled_again() -> None:
    connection = _LockingConnection()

    with pytest.raises(ConnectionError), progress._channel_turn(connection, "synthetic:EXP-1"):  # type: ignore[arg-type]
        pass

    assert connection.invalidated
