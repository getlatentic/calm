"""A run on OpenCode 2 ends only when the server says so, and leaves nothing running behind."""

from __future__ import annotations

import asyncio
import json

import httpx
import pytest

from app.domains.content_engine.infrastructure.harness.opencode_server import Model
from app.domains.content_engine.infrastructure.harness.opencode_session import EventsEndedError
from app.domains.content_engine.infrastructure.harness.opencode_v2_session import SessionV2

pytestmark = pytest.mark.asyncio

SESSION = "ses_1"


def _line(kind: str, **data: object) -> str:
    event = {"type": kind, "created": 1, "data": {"sessionID": SESSION, **data}}
    return f"data:{json.dumps(event)}\n\n"


def _session(events: list[str], *, prompt_status: int = 200) -> SessionV2:
    def serve(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/event":
            return httpx.Response(200, content="".join(events).encode())
        if request.url.path.endswith("/prompt"):
            return httpx.Response(prompt_status, json={})
        return httpx.Response(200, json={})

    client = httpx.AsyncClient(
        transport=httpx.MockTransport(serve), base_url="http://opencode.test"
    )
    return SessionV2(client, SESSION, Model("m", "http://x", "k"))


async def test_a_run_whose_events_end_before_it_goes_idle_is_an_error() -> None:
    session = _session([_line("server.connected"), _line("session.execution.started")])

    with pytest.raises(EventsEndedError):
        await session.run("go")


async def test_a_run_that_goes_idle_returns_its_steps() -> None:
    session = _session(
        [
            _line("server.connected"),
            _line("session.execution.started"),
            _line("session.execution.succeeded"),
        ]
    )

    _, steps = await session.run("go")

    assert steps.each() == []


async def test_a_refused_prompt_raises_and_leaves_no_task_collecting_events() -> None:
    session = _session([_line("server.connected")], prompt_status=500)
    before = len(asyncio.all_tasks())

    with pytest.raises(httpx.HTTPStatusError):
        await session.run("go")

    assert len(asyncio.all_tasks()) == before
