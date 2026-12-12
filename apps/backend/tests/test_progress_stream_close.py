"""A progress socket that cannot keep up with its channel is closed with a code saying why."""

from __future__ import annotations

from collections.abc import AsyncIterator
from contextlib import asynccontextmanager
from typing import cast

import pytest
from fastapi import WebSocket, status

from app.domains.experiments.api import progress_stream
from app.infra.progress_feeds import ProgressFeeds, ProgressReadError, WatcherTooSlowError


class _Socket:
    def __init__(self) -> None:
        self.closed: tuple[int, str] | None = None

    async def send_text(self, _text: str) -> None:
        raise AssertionError("nothing is sent")

    async def close(self, code: int, reason: str) -> None:
        self.closed = (code, reason)


class _Failing:
    """Feeds whose every watch fails with ``error`` on its first wait."""

    def __init__(self, error: Exception) -> None:
        self._error = error

    async def next_events(self) -> list[object]:
        raise self._error

    @asynccontextmanager
    async def watch(self, _channel: str) -> AsyncIterator[_Failing]:
        yield self


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("error", "code"),
    [
        (WatcherTooSlowError("behind"), progress_stream.CLOSE_FELL_BEHIND),
        (ProgressReadError("unreadable"), status.WS_1011_INTERNAL_ERROR),
    ],
)
async def test_the_socket_is_closed_with_the_reason(
    monkeypatch: pytest.MonkeyPatch, error: Exception, code: int
) -> None:
    monkeypatch.setattr(progress_stream, "FEEDS", cast(ProgressFeeds, _Failing(error)))
    socket = _Socket()

    await progress_stream._forward(cast(WebSocket, socket), "synthetic:EXP-1")

    assert socket.closed is not None and socket.closed[0] == code
