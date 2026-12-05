"""Failures counted per key over a sliding window, for refusing a client that keeps failing.

The counts live in this process. That is right while one process serves the API, and it keeps
nothing that outlives a restart. It is not thread-safe: use it from the event loop.
"""

from __future__ import annotations

from collections import OrderedDict, deque


class FailureWindow:
    def __init__(self, *, limit: int, window_seconds: float, max_keys: int) -> None:
        self._limit = limit
        self._window = window_seconds
        self._max_keys = max_keys
        self._failures: OrderedDict[str, deque[float]] = OrderedDict()

    def blocked(self, key: str, now: float) -> bool:
        """Whether ``key`` has failed ``limit`` times within the window."""
        recent = self._failures.get(key)
        if recent is None:
            return False
        self._forget_old(recent, now)
        if not recent:
            del self._failures[key]
            return False
        return len(recent) >= self._limit

    def record(self, key: str, now: float) -> None:
        """Count one failure of ``key``; past ``max_keys``, the longest quiet key is forgotten."""
        recent = self._failures.setdefault(key, deque())
        self._forget_old(recent, now)
        recent.append(now)
        self._failures.move_to_end(key)
        while len(self._failures) > self._max_keys:
            self._failures.popitem(last=False)

    def _forget_old(self, recent: deque[float], now: float) -> None:
        while recent and recent[0] <= now - self._window:
            recent.popleft()
