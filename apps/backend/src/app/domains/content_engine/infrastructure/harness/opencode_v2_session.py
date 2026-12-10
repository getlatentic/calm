"""One OpenCode 2 session: a prompt run to the end, and every model step it took on the way.

OpenCode 2 answers a prompt at once and runs the agent in the background, so the end of the
run is read from the server's event stream. Its events are turned into the events of
OpenCode 1 (see ``opencode_v2_events``), which the step log and the chat already read.
"""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import suppress
from dataclasses import dataclass
from pathlib import Path

import httpx
from calm.engine.tap import current_tap
from calm.json_types import JsonObject

from app.domains.content_engine.infrastructure.harness.opencode_feed import Feed
from app.domains.content_engine.infrastructure.harness.opencode_home import (
    remember_session,
    remembered_session,
)
from app.domains.content_engine.infrastructure.harness.opencode_session import (
    ANSWER_TOOL,
    RUN_TIMEOUT_SECONDS,
    EventsEndedError,
    Model,
    Steps,
    read_events,
    until_idle,
)
from app.domains.content_engine.infrastructure.harness.opencode_v2_events import Translator

#: How long the server has to take an interrupt, so a hung server never holds a stop for the
#: length of a run.
_ABORT_SECONDS = 15.0


async def _translated(
    events: AsyncIterator[JsonObject], translator: Translator, stop: Callable[[], Awaitable[None]]
) -> AsyncIterator[JsonObject]:
    """The events as 1.x events; the run is stopped as soon as the agent has given its answer."""
    stopped = False
    async for event in events:
        for translated in translator.take(event):
            yield translated
        if translator.answered and not stopped:
            stopped = True
            await stop()


@dataclass(frozen=True)
class SessionV2:
    http: httpx.AsyncClient
    id: str
    model: Model
    #: Whether the session is one an earlier server opened, with its history.
    resumed: bool = False

    @classmethod
    async def open(
        cls, http: httpx.AsyncClient, model: Model, *, kept: Path | None = None
    ) -> SessionV2:
        """A session on the server: the one ``kept`` holds if the server has it, else a new one."""
        if kept is not None and (earlier := remembered_session(kept)) is not None:
            found = await http.get(f"/api/session/{earlier}")
            if found.status_code == httpx.codes.OK:
                await _on_model(http, earlier, found.json(), model)
                remember_session(kept, earlier)
                return cls(http, earlier, model, resumed=True)
        # A session opened with a title of its own is not given one by another model call.
        opened = await http.post(
            "/api/session",
            json={"title": "engine run", "agent": "engine", "model": _named(model)},
        )
        opened.raise_for_status()
        session_id = str(opened.json()["data"]["id"])
        if kept is not None:
            remember_session(kept, session_id)
        return cls(http, session_id, model)

    async def run(self, text: str, *, report: bool = False) -> tuple[JsonObject, Steps]:
        """Run the agent on ``text`` to the end: its last message, and every step it took.

        With ``report``, what the agent writes and does is reported to the chat of the message
        being answered, as it happens.
        """
        steps, translator = Steps(self.id), Translator(self.id)
        tap = current_tap() if report else None
        feed = Feed(self.id, tap) if tap is not None else None
        async with self.http.stream("GET", "/api/event") as stream:
            events = read_events(stream.aiter_lines())
            await anext(events)
            running = until_idle(_translated(events, translator, self._stop_quietly), steps, feed)
            collecting = asyncio.ensure_future(running)
            try:
                await self._prompt(text)
                went_idle = await asyncio.wait_for(collecting, timeout=RUN_TIMEOUT_SECONDS)
            except TimeoutError:
                await self._stop_quietly()
                raise
            finally:
                collecting.cancel()
                with suppress(asyncio.CancelledError, Exception):
                    await collecting
        if not went_idle:
            raise EventsEndedError("the OpenCode server ended its events mid-run")
        return _last(steps, translator), steps

    async def _stop_quietly(self) -> None:
        """Stop the run a timeout left going; an unreachable server has nothing to stop."""
        with suppress(httpx.HTTPError):
            await self.abort()

    async def abort(self) -> None:
        """Ask the server to stop the agent's run, which ends the run in progress."""
        stopped = await self.http.post(f"/api/session/{self.id}/interrupt", timeout=_ABORT_SECONDS)
        stopped.raise_for_status()

    async def _prompt(self, text: str) -> None:
        queued = await self.http.post(f"/api/session/{self.id}/prompt", json={"text": text})
        queued.raise_for_status()


def _named(model: Model) -> JsonObject:
    return {"id": model.id, "providerID": "engine"}


async def _on_model(http: httpx.AsyncClient, session_id: str, found: object, model: Model) -> None:
    """Move a kept session onto ``model``: a session keeps the model it was opened with.

    A chat opened before the engine's model changed would otherwise ask for a model the server
    no longer has, and every message would fail with "Model unavailable".
    """
    data = found.get("data") if isinstance(found, dict) else None
    held = data.get("model") if isinstance(data, dict) else None
    if isinstance(held, dict) and held.get("id") == model.id:
        return
    moved = await http.post(f"/api/session/{session_id}/model", json={"model": _named(model)})
    moved.raise_for_status()


def _given(part: JsonObject) -> JsonObject | None:
    """What a part gave through the answer tool, when it is a completed call of it."""
    state = part.get("state")
    if part.get("tool") != ANSWER_TOOL or not isinstance(state, dict):
        return None
    answer = state.get("input")
    return answer if state.get("status") == "completed" and isinstance(answer, dict) else None


def _answered(steps: Steps) -> JsonObject | None:
    """What the agent last gave through the answer tool, when it did."""
    gave = [
        _given(part)
        for step in steps.each()
        for part in (step["parts"] if isinstance(step["parts"], list) else [])
        if isinstance(part, dict)
    ]
    return next((answer for answer in reversed(gave) if answer is not None), None)


def _last(steps: Steps, translator: Translator) -> JsonObject:
    """The run's last message as OpenCode 1 gives a reply: its parts, its error, its answer."""
    every = steps.each()
    last: JsonObject = every[-1] if every else {"info": {}, "parts": []}
    info = last["info"] if isinstance(last["info"], dict) else {}
    extra: JsonObject = {}
    if translator.failure is not None:
        extra["error"] = translator.failure
    elif not every:
        extra["error"] = "the run ended before the agent took a step"
    if (answer := _answered(steps)) is not None:
        extra["structured"] = answer
    return {**last, "info": {**info, **extra}}
