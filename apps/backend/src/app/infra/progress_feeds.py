"""One database reader per progress channel in this process, shared by everyone watching it.

If each open page read the table itself, a channel with ten pages open would cost ten reads
every half second; here it costs one. A channel's reader starts with its first watcher and
stops with its last.

Everything here runs on the API's one event loop, so the channel map has one owner and needs
no lock: nothing awaits between looking a channel up and changing it.
"""

from __future__ import annotations

import asyncio
import logging
import math
import time
from collections import deque
from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager
from dataclasses import dataclass

from calm.json_types import JsonObject
from sqlalchemy.ext.asyncio import AsyncSession

from app.infra import progress

logger = logging.getLogger(__name__)


class WatcherTooSlowError(RuntimeError):
    """A watcher fell further behind than the events its channel keeps in memory."""


@dataclass(frozen=True)
class FeedLimits:
    """How often a channel is read, and how much of it is held."""

    poll_seconds: float = 0.5
    #: Events one read returns; the rest come on the next read.
    read_at_most: int = 500
    #: Recent events kept for watchers still sending earlier ones.
    kept_in_memory: int = 2000
    #: Each database read's time limit.
    read_timeout_seconds: float = 10.0
    #: How often events older than a day are deleted, as a channel gets its first watcher.
    forget_every_seconds: float = 3600.0

    def __post_init__(self) -> None:
        """Refuse limits that would drop a read's events before anyone could send them."""
        if self.kept_in_memory < self.read_at_most:
            raise ValueError("a channel must keep at least one read's worth of events")


class _Channel:
    """The events read on one channel, its reader, and how many are watching it."""

    def __init__(self, name: str, kept: int) -> None:
        self.name = name
        self.watchers = 0
        self.position: int | None = None
        self.reader: asyncio.Task[None] | None = None
        self._events: deque[tuple[int, JsonObject]] = deque(maxlen=kept)
        self._dropped_through = 0
        self._failure: Exception | None = None
        self._changed = asyncio.Event()

    def begin(self, position: int) -> None:
        self.position = position
        self._announce()

    def add(self, events: list[tuple[int, JsonObject]]) -> None:
        for event in events:
            if len(self._events) == self._events.maxlen:
                self._dropped_through = self._events[0][0]
            self._events.append(event)
        if events:
            self.position = events[-1][0]
            self._announce()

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
            raise self._failure

    def _announce(self) -> None:
        changed, self._changed = self._changed, asyncio.Event()
        changed.set()


class Watch:
    """One watcher's place on a channel."""

    def __init__(self, channel: _Channel, seen: int) -> None:
        self._channel = channel
        self._seen = seen

    async def next_events(self) -> list[JsonObject]:
        """The events written since the last call, oldest first; waits for at least one."""
        while True:
            fresh = self._channel.since(self._seen)
            if fresh:
                self._seen = fresh[-1][0]
                return [payload for _event_id, payload in fresh]
            await self._channel.changed()


class ProgressFeeds:
    """The channels being watched in this process, each read once for all its watchers."""

    def __init__(
        self, sessions: Callable[[], AsyncSession], limits: FeedLimits | None = None
    ) -> None:
        self._sessions = sessions
        self._limits = limits or FeedLimits()
        self._channels: dict[str, _Channel] = {}
        self._forgot_at = -math.inf

    @asynccontextmanager
    async def watch(self, channel: str) -> AsyncIterator[Watch]:
        """Watch ``channel`` for what is written to it from now on."""
        watched = self._join(channel)
        try:
            while watched.position is None:
                await watched.changed()
            yield Watch(watched, watched.position)
        finally:
            self._leave(watched)

    def _join(self, name: str) -> _Channel:
        watched = self._channels.get(name)
        if watched is None:
            watched = _Channel(name, self._limits.kept_in_memory)
            watched.reader = asyncio.create_task(self._read(watched))
            self._channels[name] = watched
        watched.watchers += 1
        return watched

    def _leave(self, watched: _Channel) -> None:
        watched.watchers -= 1
        if watched.watchers > 0:
            return
        if watched.reader is not None:
            watched.reader.cancel()
        self._forget(watched)

    def _forget(self, watched: _Channel) -> None:
        if self._channels.get(watched.name) is watched:
            del self._channels[watched.name]

    async def _read(self, watched: _Channel) -> None:
        """Read the channel's new events every poll until cancelled, for all its watchers."""
        try:
            watched.begin(await self._starting_point(watched.name))
            while True:
                await asyncio.sleep(self._limits.poll_seconds)
                watched.add(await self._events_after(watched))
        except Exception as failure:  # noqa: BLE001 - every watcher is told, and a new one starts afresh
            logger.warning("progress channel %s could not be read", watched.name, exc_info=True)
            self._forget(watched)
            watched.fail(failure)

    async def _starting_point(self, channel: str) -> int:
        async with asyncio.timeout(self._limits.read_timeout_seconds), self._sessions() as session:
            now = time.monotonic()
            if now - self._forgot_at >= self._limits.forget_every_seconds:
                self._forgot_at = now
                await progress.forget_old(session)
            return await progress.latest(session, channel)

    async def _events_after(self, watched: _Channel) -> list[tuple[int, JsonObject]]:
        position = watched.position or 0
        async with asyncio.timeout(self._limits.read_timeout_seconds), self._sessions() as session:
            return await progress.after(session, watched.name, position, self._limits.read_at_most)
