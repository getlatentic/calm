"""The ACP client's time limits and its cancel, against agents that misbehave.

No agent binary is needed: each test stands in for the agent's side of the connection.
"""

from __future__ import annotations

import asyncio
import logging
import os
from pathlib import Path

import pytest
from acp import RequestError
from acp.schema import ListSessionsResponse

from app.domains.content_engine.infrastructure.harness import acp
from app.domains.content_engine.infrastructure.harness.acp import _Listener

pytestmark = pytest.mark.asyncio


class _Silent:
    """A connection whose agent never answers."""

    async def list_sessions(self) -> None:
        await asyncio.Event().wait()

    async def new_session(self, **kwargs: object) -> None:
        await asyncio.Event().wait()

    async def prompt(self, **kwargs: object) -> None:
        await asyncio.Event().wait()


class _Closed:
    """A connection that closes before the agent answers the barrier."""

    async def list_sessions(self) -> None:
        raise ConnectionError("Connection closed")


class _Garbled:
    """A connection whose agent answers the barrier with a reply the SDK cannot read."""

    async def list_sessions(self) -> None:
        ListSessionsResponse.model_validate({})


async def test_a_cancel_the_agent_never_takes_is_logged_unless_its_turn_ended(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture, tmp_path: Path
) -> None:
    monkeypatch.setattr(acp, "_CANCEL_SECONDS", 0.05)
    agent = acp.AcpAgent(_Silent(), _Listener(), tmp_path / "agent.stderr")  # type: ignore[arg-type]
    running, ended = asyncio.Event(), asyncio.Event()
    ended.set()

    with caplog.at_level(logging.WARNING, logger=acp.__name__):
        await agent._cancelled("s-running", running)
        await agent._cancelled("s-ended", ended)

    logged = [record.getMessage() for record in caplog.records]
    assert logged == ["the agent did not take the cancel of s-running"]


async def test_an_agent_that_never_answers_fails_each_step_once_its_time_is_up(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(acp, "_OPEN_SECONDS", 0.05)
    monkeypatch.setattr(acp, "_TURN_SECONDS", 0.05)
    (tmp_path / "agent.stderr").write_text("", encoding="utf-8")
    agent = acp.AcpAgent(_Silent(), _Listener(), tmp_path / "agent.stderr")  # type: ignore[arg-type]

    with pytest.raises(acp.AcpError, match="session/new: TimeoutError"):
        await asyncio.wait_for(agent.new_session(tmp_path), timeout=10)
    with pytest.raises(acp.AcpError, match="session/prompt: TimeoutError"):
        await asyncio.wait_for(agent.prompt("s-1", "Check this.", model_calls=3), timeout=10)


async def test_a_reply_the_sdk_cannot_read_still_shows_the_cancel_was_taken(
    caplog: pytest.LogCaptureFixture, tmp_path: Path
) -> None:
    agent = acp.AcpAgent(_Garbled(), _Listener(), tmp_path / "agent.stderr")  # type: ignore[arg-type]

    with caplog.at_level(logging.WARNING, logger=acp.__name__):
        await agent._cancelled("s-1", asyncio.Event())

    assert caplog.records == []


async def test_a_connection_closed_after_the_turn_is_the_cancel_taken_and_before_it_is_logged(
    caplog: pytest.LogCaptureFixture, tmp_path: Path
) -> None:
    agent = acp.AcpAgent(_Closed(), _Listener(), tmp_path / "agent.stderr")  # type: ignore[arg-type]
    running, ended = asyncio.Event(), asyncio.Event()
    ended.set()

    with caplog.at_level(logging.WARNING, logger=acp.__name__):
        await agent._cancelled("s-ended", ended)
        await agent._cancelled("s-running", running)

    assert [r.getMessage() for r in caplog.records] == [
        "the agent did not take the cancel of s-running"
    ]


async def test_an_agent_that_never_answers_its_handshake_fails_once_its_time_is_up(
    monkeypatch: pytest.MonkeyPatch, tmp_path: Path
) -> None:
    monkeypatch.setattr(acp, "_OPEN_SECONDS", 0.2)

    with pytest.raises(acp.AcpError, match="initialize: TimeoutError"):
        async with (
            asyncio.timeout(10),
            acp.launched(("sleep", "30"), env=dict(os.environ), cwd=tmp_path),
        ):
            pass


class _Stalled:
    """An agent connection whose cancel never goes out."""

    async def cancel(self, **kwargs: object) -> None:
        await asyncio.Event().wait()


async def test_a_limit_cancel_the_agent_never_takes_is_logged_with_its_session(
    monkeypatch: pytest.MonkeyPatch, caplog: pytest.LogCaptureFixture
) -> None:
    monkeypatch.setattr(acp, "_CANCEL_SECONDS", 0.05)
    listener = _Listener()
    listener.on_connect(_Stalled())  # type: ignore[arg-type]
    listener.turn = acp.Turn(model_calls_allowed=1, ran_at_the_limit=True)

    with caplog.at_level(logging.WARNING, logger=acp.__name__):
        await asyncio.wait_for(listener.session_update("s-1", object()), timeout=10)

    assert [r.getMessage() for r in caplog.records] == [
        "the agent did not take the limit's cancel of s-1"
    ]


class _Refused:
    """An agent with no ``session/list``: it answers the barrier with method-not-found."""

    async def list_sessions(self) -> None:
        raise RequestError.method_not_found("session/list")


async def test_an_agent_that_refuses_the_barrier_has_taken_the_cancel(
    caplog: pytest.LogCaptureFixture, tmp_path: Path
) -> None:
    agent = acp.AcpAgent(_Refused(), _Listener(), tmp_path / "agent.stderr")  # type: ignore[arg-type]

    with caplog.at_level(logging.WARNING, logger=acp.__name__):
        await agent._cancelled("s-1", asyncio.Event())

    assert caplog.records == []


class _Gone:
    """An agent connection that has closed."""

    async def cancel(self, **kwargs: object) -> None:
        raise ConnectionError("Connection closed")


async def test_a_limit_cancel_on_a_closed_connection_is_logged_with_its_session(
    caplog: pytest.LogCaptureFixture,
) -> None:
    listener = _Listener()
    listener.on_connect(_Gone())  # type: ignore[arg-type]
    listener.turn = acp.Turn(model_calls_allowed=1, ran_at_the_limit=True)

    with caplog.at_level(logging.WARNING, logger=acp.__name__):
        await listener.session_update("s-1", object())

    assert [r.getMessage() for r in caplog.records] == [
        "the agent did not take the limit's cancel of s-1"
    ]
