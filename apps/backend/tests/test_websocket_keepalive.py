"""A quiet websocket is kept alive by the server's pings, so nginx does not close it.

nginx closes a proxied connection that carries nothing for ``proxy_read_timeout`` (300 s); a
progress channel can be quiet for longer. uvicorn's ``websockets-sansio`` protocol, which the
API runs, pings only from uvicorn 0.44 on: this runs a real uvicorn server with it and reads
the raw frames a quiet socket receives. ``test_deployed_server_command`` checks that the
deployed flags keep pings on, at an interval nginx allows.
"""

from __future__ import annotations

import asyncio
import base64
import contextlib
import os
import socket
from collections.abc import AsyncGenerator

import pytest
import uvicorn
from starlette.applications import Starlette
from starlette.routing import WebSocketRoute
from starlette.websockets import WebSocket

_PING = 0x9


async def _quiet(websocket: WebSocket) -> None:
    await websocket.accept()
    await websocket.receive()


@contextlib.asynccontextmanager
async def _server(ping_seconds: float) -> AsyncGenerator[int]:
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        port = int(sock.getsockname()[1])
        config = uvicorn.Config(
            Starlette(routes=[WebSocketRoute("/quiet", _quiet)]),
            ws="websockets-sansio",
            ws_ping_interval=ping_seconds,
            log_level="warning",
        )
        server = uvicorn.Server(config)
        serving = asyncio.create_task(server.serve(sockets=[sock]))
        try:
            async with asyncio.timeout(10):
                while not server.started:
                    assert not serving.done(), "the server stopped while starting"
                    await asyncio.sleep(0.01)
            yield port
        finally:
            server.should_exit = True
            await serving


async def _first_frame_opcode(port: int) -> int:
    reader, writer = await asyncio.open_connection("127.0.0.1", port)
    key = base64.b64encode(os.urandom(16)).decode()
    writer.write(
        (
            "GET /quiet HTTP/1.1\r\nHost: 127.0.0.1\r\nUpgrade: websocket\r\n"
            f"Connection: Upgrade\r\nSec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n"
        ).encode()
    )
    await writer.drain()
    try:
        async with asyncio.timeout(5):
            await reader.readuntil(b"\r\n\r\n")
            header = await reader.readexactly(2)
        return header[0] & 0x0F
    finally:
        writer.close()
        await writer.wait_closed()


@pytest.mark.asyncio
async def test_the_server_pings_a_quiet_websocket() -> None:
    async with _server(ping_seconds=0.2) as port:
        assert await _first_frame_opcode(port) == _PING
