"""Redis pub/sub → WebSocket relay for experiment progress streams.

Both experiment progress endpoints (synthetic-test flows, term-plan
generation) are server→client streams: the worker publishes progress events
to a Redis channel and the browser listens. The naive implementation is a
``while True`` that forwards pub/sub messages and never reads from the
socket — which leaks the handler coroutine.

Why reading matters: ``WebSocketDisconnect`` is only surfaced when the
handler *receives* from the socket. A send-only loop on an idle channel
spins forever and never observes either a client close (browser navigates
away) or a server-initiated disconnect (uvicorn ``--reload`` / graceful
shutdown delivers a ``websocket.disconnect`` ASGI message the same way a
client close does). The leaked coroutine then blocks uvicorn's graceful
shutdown indefinitely — the "Waiting for background tasks to complete.
(CTRL+C to force quit)" hang.

The fix here runs the forwarder and a disconnect-watcher concurrently and
tears everything down as soon as either finishes.
"""

from __future__ import annotations

import asyncio
import contextlib
import logging

from fastapi import WebSocket, WebSocketDisconnect
from redis.asyncio.client import PubSub

from app.infra.redis_client import get_async_redis_client

logger = logging.getLogger(__name__)


async def _forward_pubsub(websocket: WebSocket, pubsub: PubSub) -> None:
    """Forward every channel message to the socket until cancelled or it errors."""
    while True:
        message = await pubsub.get_message(ignore_subscribe_messages=True, timeout=1.0)
        if message is None:
            continue
        data = message.get("data")
        if data is None:
            continue
        await websocket.send_text(data if isinstance(data, str) else data.decode("utf-8"))


async def _wait_for_disconnect(websocket: WebSocket) -> None:
    """Resolve when the peer goes away.

    These are server→client streams; the client never sends data frames, so
    the first inbound message is always the disconnect. Reading is the only
    way Starlette surfaces a client close — or a server-shutdown disconnect —
    to the handler, so this is what lets graceful shutdown actually complete.
    """
    with contextlib.suppress(WebSocketDisconnect):
        while True:
            await websocket.receive()


async def stream_channel_to_websocket(websocket: WebSocket, channel: str) -> None:
    """Accept the socket and relay ``channel`` to it until either side closes.

    Cancels both the forwarder and the disconnect-watcher and unsubscribes
    the pub/sub the moment one of them finishes, so no coroutine is left
    spinning after the connection ends.
    """
    await websocket.accept()
    client = get_async_redis_client()
    pubsub = client.pubsub()
    await pubsub.subscribe(channel)

    forward = asyncio.ensure_future(_forward_pubsub(websocket, pubsub))
    watch = asyncio.ensure_future(_wait_for_disconnect(websocket))
    try:
        done, _pending = await asyncio.wait(
            {forward, watch}, return_when=asyncio.FIRST_COMPLETED
        )
        # Surface a genuine forwarder error (not a normal disconnect) to the
        # log so a broken stream isn't swallowed by the teardown below.
        for task in done:
            if task is forward and not task.cancelled():
                exc = task.exception()
                if exc is not None and not isinstance(exc, WebSocketDisconnect):
                    logger.warning("progress stream forwarder failed: %s", exc)
    finally:
        forward.cancel()
        watch.cancel()
        with contextlib.suppress(Exception):
            await pubsub.unsubscribe(channel)
        with contextlib.suppress(Exception):
            await pubsub.close()
        # Close the client too — closing only the pubsub leaks the underlying
        # connection pool, one per WebSocket lifecycle.
        with contextlib.suppress(Exception):
            await client.aclose()
