"""Every page watching a progress channel is fed by one reader of the table, on real MySQL."""

from __future__ import annotations

import asyncio
from collections.abc import Callable

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.infra import progress
from app.infra.progress_feeds import (
    FeedLimits,
    ProgressFeeds,
    ProgressReadError,
    Watch,
    WatcherTooSlowError,
    _Channel,
)

_POLL = 0.05


class _CountedSessions:
    """The test's sessions, counting how many the feeds open: one per database read."""

    def __init__(self, sessions: Callable[[], AsyncSession]) -> None:
        self.source = sessions
        self.opened = 0

    def __call__(self) -> AsyncSession:
        self.opened += 1
        return self.source()


@pytest.fixture
def sessions(session_factory) -> _CountedSessions:
    return _CountedSessions(session_factory)


def _feeds(sessions: _CountedSessions, poll_seconds: float = _POLL, **limits: int) -> ProgressFeeds:
    return ProgressFeeds(sessions, FeedLimits(poll_seconds=poll_seconds, **limits))


async def _until(done: Callable[[], bool]) -> None:
    async with asyncio.timeout(10):
        while not done():
            await asyncio.sleep(_POLL / 5)


@pytest.mark.asyncio
async def test_each_watcher_gets_only_what_is_written_after_it_starts(sessions) -> None:
    feeds = _feeds(sessions)
    progress.publish("synthetic:EXP-1", {"phase": "before"})

    async with feeds.watch("synthetic:EXP-1") as first:
        progress.publish("synthetic:EXP-1", {"done": 1})
        assert await first.next_events() == [{"done": 1}]

        async with feeds.watch("synthetic:EXP-1") as second:
            progress.publish("synthetic:EXP-2", {"phase": "elsewhere"})
            progress.publish("synthetic:EXP-1", {"done": 2})

            assert await first.next_events() == [{"done": 2}]
            assert await second.next_events() == [{"done": 2}]


@pytest.mark.asyncio
async def test_a_channel_is_read_by_one_task_however_many_are_watching(
    sessions, monkeypatch
) -> None:
    feeds = _feeds(sessions)
    readers: set[asyncio.Task[object] | None] = set()
    read = progress.after

    async def recorded(session, channel, seen, limit):
        readers.add(asyncio.current_task())
        return await read(session, channel, seen, limit)

    monkeypatch.setattr(progress, "after", recorded)
    async with (
        feeds.watch("synthetic:EXP-1") as first,
        feeds.watch("synthetic:EXP-1") as second,
        feeds.watch("synthetic:EXP-1") as third,
    ):
        progress.publish("synthetic:EXP-1", {"done": 1})
        for watch in (first, second, third):
            assert await watch.next_events() == [{"done": 1}]

    assert len(readers) == 1


@pytest.mark.asyncio
async def test_a_watcher_joining_late_gets_nothing_written_before_it_joined(sessions) -> None:
    feeds = _feeds(sessions)
    async with feeds.watch("synthetic:EXP-1") as first:
        progress.publish("synthetic:EXP-1", {"done": 1})
        async with feeds.watch("synthetic:EXP-1") as late:
            progress.publish("synthetic:EXP-1", {"done": 2})

            assert await late.next_events() == [{"done": 2}]
        assert {"done": 1} in await first.next_events()


@pytest.mark.asyncio
async def test_the_reader_stops_with_its_last_watcher(sessions) -> None:
    feeds = _feeds(sessions)
    async with feeds.watch("synthetic:EXP-1"):
        await _until(lambda: sessions.opened >= 3)
    stopped_at = sessions.opened

    await asyncio.sleep(5 * _POLL)

    assert sessions.opened == stopped_at


@pytest.mark.asyncio
async def test_a_watcher_too_far_behind_is_told(sessions) -> None:
    feeds = _feeds(sessions, read_at_most=2, kept_in_memory=2)
    async with feeds.watch("synthetic:EXP-1") as watch:
        for done in range(4):
            progress.publish("synthetic:EXP-1", {"done": done})
        # The start, then reads of two, two and none: the fourth session is the last read.
        await _until(lambda: sessions.opened >= 4)

        with pytest.raises(WatcherTooSlowError):
            await watch.next_events()


@pytest.mark.asyncio
async def test_a_failed_read_reaches_every_watcher_and_the_next_starts_afresh(sessions) -> None:
    feeds = _feeds(sessions)
    healthy = sessions.source

    def broken() -> AsyncSession:
        raise ConnectionError("database gone")

    async with feeds.watch("synthetic:EXP-1") as first, feeds.watch("synthetic:EXP-1") as second:
        sessions.source = broken
        for watch in (first, second):
            with pytest.raises(ProgressReadError) as raised:
                await watch.next_events()
            assert isinstance(raised.value.__cause__, ConnectionError)

    sessions.source = healthy
    async with feeds.watch("synthetic:EXP-1") as again:
        progress.publish("synthetic:EXP-1", {"done": 1})
        assert await again.next_events() == [{"done": 1}]


def test_a_channel_keeps_at_least_one_reads_worth_of_events() -> None:
    with pytest.raises(ValueError, match="one read's worth"):
        FeedLimits(read_at_most=10, kept_in_memory=5)


@pytest.mark.asyncio
async def test_events_every_watcher_has_had_are_no_longer_held(sessions) -> None:
    feeds = _feeds(sessions)
    async with feeds.watch("synthetic:EXP-1") as first, feeds.watch("synthetic:EXP-1") as second:
        for done in range(3):
            progress.publish("synthetic:EXP-1", {"done": done})
        assert len(await first.next_events()) == 3
        assert first.kept == 3, "the second watcher has not had them"

        assert len(await second.next_events()) == 3
        assert first.kept == 0


@pytest.mark.asyncio
async def test_a_full_read_is_followed_at_once_by_the_next(sessions) -> None:
    feeds = _feeds(sessions, poll_seconds=60, read_at_most=2)
    async with feeds.watch("synthetic:EXP-1") as watch:
        for done in range(5):
            progress.publish("synthetic:EXP-1", {"done": done})
        got: list[object] = []
        async with asyncio.timeout(10):  # far less than one 60 s poll
            while len(got) < 5:
                got += await watch.next_events()

    assert got == [{"done": done} for done in range(5)]


@pytest.mark.asyncio
async def test_watchers_starting_together_miss_nothing_written_while_they_start(
    sessions, monkeypatch
) -> None:
    """B reads its place first, an event is written, then A reads its place and is done first."""
    feeds = _feeds(sessions)
    real = progress.latest
    a_may_read, b_may_finish, b_has_read = asyncio.Event(), asyncio.Event(), asyncio.Event()

    async def latest(session, channel):
        if asyncio.current_task().get_name() == "A":
            await a_may_read.wait()
            return await real(session, channel)
        place = await real(session, channel)
        b_has_read.set()
        await b_may_finish.wait()
        return place

    monkeypatch.setattr(progress, "latest", latest)
    got: dict[str, list[object]] = {}
    both_started = asyncio.Barrier(3)

    async def watcher() -> None:
        async with feeds.watch("synthetic:EXP-1") as watch:
            await both_started.wait()
            mine = got.setdefault(asyncio.current_task().get_name(), [])
            while {"done": "after"} not in mine:
                mine += await watch.next_events()

    async with asyncio.timeout(10), asyncio.TaskGroup() as group:
        group.create_task(watcher(), name="A")
        group.create_task(watcher(), name="B")
        await b_has_read.wait()
        progress.publish("synthetic:EXP-1", {"done": "while starting"})
        a_may_read.set()
        await _until(
            lambda: any(w.seen is not None for c in feeds._channels.values() for w in c.watches)
        )
        b_may_finish.set()
        await both_started.wait()
        progress.publish("synthetic:EXP-1", {"done": "after"})

    assert got["B"] == [{"done": "while starting"}, {"done": "after"}]
    assert got["A"] == [{"done": "after"}]


@pytest.mark.asyncio
async def test_a_watcher_whose_start_fails_is_told_the_channel_is_unreadable(sessions) -> None:
    def broken() -> AsyncSession:
        raise ConnectionError("database gone")

    sessions.source = broken
    with pytest.raises(ProgressReadError) as raised:
        async with _feeds(sessions).watch("synthetic:EXP-1"):
            pass
    assert isinstance(raised.value.__cause__, ConnectionError)


def test_reading_starts_at_the_lowest_place_even_of_a_watcher_that_left() -> None:
    """A places itself at 10 and leaves; D, joining after, also reads 10; B, slower, reads 12."""
    channel = _Channel("synthetic:EXP-1", kept=10)
    a, b = Watch(channel), Watch(channel)
    channel.watches |= {a, b}
    a.seen = 10
    channel.try_to_begin()
    channel.watches.discard(a)
    d = Watch(channel)
    channel.watches.add(d)
    b.seen = 12
    channel.try_to_begin()
    d.seen = 10
    channel.try_to_begin()

    assert channel.position == 10
