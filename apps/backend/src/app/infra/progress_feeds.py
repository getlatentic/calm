"""One database reader per progress channel in this process, shared by everyone watching it.

If each open page read the table itself, a channel with ten pages open would cost ten reads
every half second; here it costs one. A channel's reader starts with its first watcher and
stops with its last. Readers also delete day-old events, a bounded batch at a time, so no
page waits on that cleanup.

Everything here runs on the API's one event loop, so the channel map has one owner and needs
no lock: nothing awaits between looking a channel up and changing it.
"""

from __future__ import annotations

import asyncio
import logging
import math
import time
from collections import deque
from collections.abc import AsyncGenerator, Callable
from contextlib import asynccontextmanager
from dataclasses import dataclass

from calm.json_types import JsonObject
from sqlalchemy.ext.asyncio import AsyncSession

from app.infra import progress

logger = logging.getLogger(__name__)


class WatcherTooSlowError(RuntimeError):
    """A watcher fell further behind than the events its channel keeps in memory."""


class ProgressReadError(RuntimeError):
    """The channel's reader could not read the table; every watcher of it is told."""


@dataclass(frozen=True)
class FeedLimits:
    """How often a channel is read, and how much of it is held."""

    poll_seconds: float = 0.5
    #: Events one read returns; a full read is followed at once by the next.
    read_at_most: int = 500
    #: Events kept for the slowest watcher; one further behind is told it fell behind.
    kept_in_memory: int = 2000
    #: Each database read's time limit.
    read_timeout_seconds: float = 10.0
    #: How often readers delete events older than a day, once the last cleanup has finished.
    forget_every_seconds: float = 3600.0

    def __post_init__(self) -> None:
        """Refuse limits that would drop a read's events before anyone could send them."""
        if self.kept_in_memory < self.read_at_most:
            raise ValueError("a channel must keep at least one read's worth of events")


class Watch:
    """One watcher's place on a channel: the last event id it has had, once it has started."""

    def __init__(self, channel: _Channel) -> None:
        self.seen: int | None = None
        self._channel = channel

    @property
    def kept(self) -> int:
        """How many events the channel holds in memory for its watchers."""
        return self._channel.kept

    async def next_events(self) -> list[JsonObject]:
        """The events written since the last call, oldest first; waits for at least one."""
        while True:
            if self.seen is None:
                raise RuntimeError("a watch reads only once watch() has placed it")
            fresh = self._channel.since(self.seen)
            if fresh:
                self.seen = fresh[-1][0]
                self._channel.trim()
                return [payload for _event_id, payload in fresh]
            await self._channel.changed()


class _Channel:
    """The events read on one channel, its reader, and who is watching it."""

    def __init__(self, name: str, kept: int) -> None:
        self.name = name
        self.watches: set[Watch] = set()
        self.position: int | None = None
        self.reader: asyncio.Task[None] | None = None
        self._events: deque[tuple[int, JsonObject]] = deque(maxlen=kept)
        self._dropped_through = 0
        #: The watchers still starting when the first one placed itself; reading waits for them.
        self._awaited: set[Watch] | None = None
        #: The lowest place read before reading started.
        self._lowest: int | None = None
        self._failure: Exception | None = None
        self._changed = asyncio.Event()

    @property
    def kept(self) -> int:
        """How many events are held for watchers that have not had them yet."""
        return len(self._events)

    def try_to_begin(self) -> None:
        """Start reading once every watcher that started alongside the first has its place.

        Reading starts after the lowest place any of them read, even one that has since left,
        so none misses an event. A watcher that starts later reads its place after the first
        one did, and places only grow, so its place is no lower.
        """
        if self.position is not None:
            return
        places = [watch.seen for watch in self.watches if watch.seen is not None]
        if self._lowest is not None:
            places.append(self._lowest)
        if not places:
            return
        self._lowest = min(places)
        if self._awaited is None:
            self._awaited = {watch for watch in self.watches if watch.seen is None}
        self._awaited = {w for w in self._awaited if w.seen is None and w in self.watches}
        if not self._awaited:
            self.position = self._lowest
            self._announce()

    def add(self, events: list[tuple[int, JsonObject]]) -> None:
        for event in events:
            if len(self._events) == self._events.maxlen:
                self._dropped_through = self._events[0][0]
            self._events.append(event)
        if events:
            self.position = events[-1][0]
            self._announce()

    def trim(self) -> None:
        """Drop the events every watcher has had; a watcher still starting holds them all."""
        seen = [watch.seen for watch in self.watches]
        if not seen or None in seen:
            return
        everyone_has = min(position for position in seen if position is not None)
        while self._events and self._events[0][0] <= everyone_has:
            self._events.popleft()

    def fail(self, failure: Exception) -> None:
        self._failure = failure
        self._announce()

    def since(self, seen: int) -> list[tuple[int, JsonObject]]:
        """The kept events after ``seen``; raises if some of them are no longer kept."""
        if seen < self._dropped_through:
            raise WatcherTooSlowError(f"a watcher of {self.name} fell behind")
        return [event for event in self._events if event[0] > seen]

    async def changed(self) -> None:
        """Wait for the reader's next news: where watching starts, new events, or a failure."""
        if self._failure is None:
            await self._changed.wait()
        if self._failure is not None:
            raise ProgressReadError(f"progress channel {self.name} could not be read") from (
                self._failure
            )

    def _announce(self) -> None:
        changed, self._changed = self._changed, asyncio.Event()
        changed.set()


class ProgressFeeds:
    """The channels being watched in this process, each read once for all its watchers."""

    def __init__(
        self, sessions: Callable[[], AsyncSession], limits: FeedLimits | None = None
    ) -> None:
        self._sessions = sessions
        self._limits = limits or FeedLimits()
        self._channels: dict[str, _Channel] = {}
        self._forget_due = -math.inf
        self._forgetting = False

    @asynccontextmanager
    async def watch(self, channel: str) -> AsyncGenerator[Watch]:
        """Watch ``channel`` for what is written to it after this call."""
        watched = self._join(channel)
        watch = Watch(watched)
        watched.watches.add(watch)
        try:
            try:
                watch.seen = await self._starting_point(channel)
            except Exception as failure:
                raise ProgressReadError(f"progress channel {channel} could not be read") from (
                    failure
                )
            watched.try_to_begin()
            yield watch
        finally:
            self._leave(watched, watch)

    def _join(self, name: str) -> _Channel:
        watched = self._channels.get(name)
        if watched is None or not self._usable(watched):
            watched = _Channel(name, self._limits.kept_in_memory)
            watched.reader = asyncio.create_task(self._read(watched))
            self._channels[name] = watched
        return watched

    @staticmethod
    def _usable(watched: _Channel) -> bool:
        """Whether the channel's reader runs on this loop; one left by a closed loop is not."""
        reader = watched.reader
        return (
            reader is not None
            and not reader.done()
            and reader.get_loop() is asyncio.get_running_loop()
        )

    def _leave(self, watched: _Channel, watch: Watch) -> None:
        watched.watches.discard(watch)
        if watched.watches:
            watched.try_to_begin()
            watched.trim()
            return
        if watched.reader is not None:
            watched.reader.cancel()
        if self._channels.get(watched.name) is watched:
            del self._channels[watched.name]

    async def _read(self, watched: _Channel) -> None:
        """Read the channel's new events until cancelled, for all its watchers."""
        try:
            while watched.position is None:
                await watched.changed()
            while True:
                events = await self._events_after(watched.name, watched.position)
                watched.add(events)
                watched.trim()
                if len(events) < self._limits.read_at_most:
                    await self._forget_some()
                    await asyncio.sleep(self._limits.poll_seconds)
        except Exception as failure:  # noqa: BLE001 - every watcher is told, and a new one starts afresh
            logger.warning("progress channel %s could not be read", watched.name, exc_info=True)
            if self._channels.get(watched.name) is watched:
                del self._channels[watched.name]
            watched.fail(failure)

    async def _starting_point(self, channel: str) -> int:
        async with asyncio.timeout(self._limits.read_timeout_seconds), self._sessions() as session:
            return await progress.latest(session, channel)

    async def _forget_some(self) -> None:
        """Delete one batch of day-old events when cleanup is due; a failure waits for the next."""
        if self._forgetting or time.monotonic() < self._forget_due:
            return
        self._forgetting = True
        deleted = 0
        try:
            async with (
                asyncio.timeout(self._limits.read_timeout_seconds),
                self._sessions() as session,
            ):
                deleted = await progress.forget_old(session)
        except Exception:  # noqa: BLE001 - cleanup must never stop a channel's events
            logger.warning("old progress events could not be deleted", exc_info=True)
        finally:
            self._forgetting = False
        if deleted < progress.FORGET_AT_MOST:
            self._forget_due = time.monotonic() + self._limits.forget_every_seconds

    async def _events_after(self, channel: str, position: int) -> list[tuple[int, JsonObject]]:
        async with asyncio.timeout(self._limits.read_timeout_seconds), self._sessions() as session:
            return await progress.after(session, channel, position, self._limits.read_at_most)
