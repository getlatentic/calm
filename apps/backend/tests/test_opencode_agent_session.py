"""A run on OpenCode 2 ends only when the server says so, and leaves nothing running behind."""

from __future__ import annotations

import asyncio
import json

import httpx
import pytest
from calm.json_types import JsonObject

from app.domains.content_engine.infrastructure.harness.opencode_agent_session import AgentSession
from app.domains.content_engine.infrastructure.harness.opencode_server import Model
from app.domains.content_engine.infrastructure.harness.opencode_session import (
    ANSWER_TOOL,
    EventsEndedError,
)

pytestmark = pytest.mark.asyncio

SESSION = "ses_1"


def _line(kind: str, **data: object) -> str:
    event = {"type": kind, "created": 1, "data": {"sessionID": SESSION, **data}}
    return f"data:{json.dumps(event)}\n\n"


def _info(reply: JsonObject) -> JsonObject:
    """The message info of a reply."""
    info = reply["info"]
    assert isinstance(info, dict)
    return info


def _session(
    events: list[str], *, prompt_status: int = 200, interrupt_status: int = 200
) -> AgentSession:
    def serve(request: httpx.Request) -> httpx.Response:
        if request.url.path == "/api/event":
            return httpx.Response(200, content="".join(events).encode())
        if request.url.path.endswith("/prompt"):
            return httpx.Response(prompt_status, json={})
        if request.url.path.endswith("/interrupt"):
            return httpx.Response(interrupt_status, json={})
        return httpx.Response(200, json={})

    client = httpx.AsyncClient(
        transport=httpx.MockTransport(serve), base_url="http://opencode.test"
    )
    return AgentSession(client, SESSION, Model("m", "http://x", "k"))


async def test_a_run_whose_events_end_before_it_goes_idle_is_an_error() -> None:
    session = _session([_line("server.connected"), _line("session.execution.started")])

    with pytest.raises(EventsEndedError):
        await session.run("go")


STEP = "msg_1"


def _a_step_that_says(text: str) -> list[str]:
    return [
        _line("session.step.started", assistantMessageID=STEP, started=1),
        _line("session.text.ended", assistantMessageID=STEP, ordinal=0, text=text),
        _line("session.step.ended", assistantMessageID=STEP, finish="stop", tokens={}),
    ]


async def test_a_run_that_goes_idle_returns_its_steps() -> None:
    session = _session(
        [
            _line("server.connected"),
            _line("session.execution.started"),
            *_a_step_that_says("done"),
            _line("session.execution.succeeded"),
        ]
    )

    reply, steps = await session.run("go")

    assert len(steps.each()) == 1 and "error" not in _info(reply)


async def test_a_run_that_ends_without_a_step_is_a_failed_run_not_an_empty_reply() -> None:
    session = _session(
        [
            _line("server.connected"),
            _line("session.execution.started"),
            _line("session.execution.succeeded"),
        ]
    )

    reply, _ = await session.run("go")

    assert _info(reply)["error"] == "the run ended before the agent took a step"


async def test_the_end_of_an_earlier_run_does_not_end_this_one() -> None:
    session = _session(
        [
            _line("server.connected"),
            _line("session.execution.interrupted"),
            _line("session.execution.started"),
            *_a_step_that_says("done"),
            _line("session.execution.succeeded"),
        ]
    )

    reply, steps = await session.run("go")

    assert len(steps.each()) == 1 and "error" not in _info(reply)


async def test_an_answer_is_kept_when_the_server_refuses_to_stop_the_run() -> None:
    answer = {"verdict": "ok"}
    session = _session(
        [
            _line("server.connected"),
            _line("session.execution.started"),
            _line("session.step.started", assistantMessageID=STEP, started=1),
            _line(
                "session.tool.input.started",
                assistantMessageID=STEP,
                id="call-1",
                name=ANSWER_TOOL,
            ),
            _line("session.tool.called", assistantMessageID=STEP, id="call-1", input=answer),
            _line("session.tool.progress", assistantMessageID=STEP, id="call-1"),
            _line("session.execution.interrupted"),
        ],
        interrupt_status=500,
    )

    reply, _ = await session.run("go")

    assert _info(reply)["structured"] == answer


async def test_a_refused_prompt_raises_and_leaves_no_task_collecting_events() -> None:
    session = _session([_line("server.connected")], prompt_status=500)
    before = len(asyncio.all_tasks())

    with pytest.raises(httpx.HTTPStatusError):
        await session.run("go")

    assert len(asyncio.all_tasks()) == before
