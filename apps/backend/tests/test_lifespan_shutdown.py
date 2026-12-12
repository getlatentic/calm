"""As the API stops, every shutdown step runs, in order, even when one before it fails."""

from __future__ import annotations

import asyncio
import contextlib
from collections.abc import AsyncGenerator
from types import SimpleNamespace

import pytest

from app import lifespan as lifespan_module


class _Steps:
    """Records each step the lifespan takes; ``failing`` names one that raises."""

    def __init__(self, failing: str | None = None) -> None:
        self.taken: list[str] = []
        self._failing = failing

    def step(self, name: str):  # noqa: ANN201 - returns the stand-in coroutine function
        async def take(*_: object, **__: object) -> None:
            self.taken.append(name)
            if name == self._failing:
                raise RuntimeError(f"{name} failed")

        return take


class _Runner:
    def __init__(self, steps: _Steps) -> None:
        self._steps = steps
        self._stopped = asyncio.Event()

    async def run(self) -> None:
        await self._stopped.wait()
        self._steps.taken.append("runner stopped")

    def stop(self) -> None:
        self._stopped.set()


def _app(steps: _Steps) -> SimpleNamespace:
    @contextlib.asynccontextmanager
    async def mcp_sessions() -> AsyncGenerator[None]:
        await steps.step("mcp start")()
        yield
        steps.taken.append("mcp sessions")

    manager = SimpleNamespace(run=mcp_sessions)
    return SimpleNamespace(
        state=SimpleNamespace(content_mcp=SimpleNamespace(session_manager=manager))
    )


def _desk(steps: _Steps, name: str) -> SimpleNamespace:
    return SimpleNamespace(
        resume=steps.step(f"{name} resumed"),
        stop_taking=lambda: steps.taken.append(f"{name} stops taking"),
        close=steps.step(f"{name} closed"),
    )


def _stand_in(monkeypatch: pytest.MonkeyPatch, steps: _Steps) -> None:
    @contextlib.asynccontextmanager
    async def session() -> AsyncGenerator[None]:
        yield

    monkeypatch.setattr(lifespan_module, "AsyncSessionLocal", session)
    monkeypatch.setattr(lifespan_module, "ensure_default_school", steps.step("default school"))
    monkeypatch.setattr(lifespan_module, "prune", lambda: None)
    monkeypatch.setattr(
        lifespan_module, "CHAT_FEED", SimpleNamespace(end_cut_off_turns=steps.step("cut off"))
    )
    monkeypatch.setattr(lifespan_module, "Runner", lambda *_: _Runner(steps))
    monkeypatch.setattr(lifespan_module, "COMMENT_DESK", _desk(steps, "comment desk"))
    monkeypatch.setattr(lifespan_module, "LESSON_DESK", _desk(steps, "lesson desk"))
    monkeypatch.setattr(
        lifespan_module,
        "LIVE_CONVERSATIONS",
        SimpleNamespace(close_all=steps.step("live conversations")),
    )
    monkeypatch.setattr(lifespan_module, "close_engines", steps.step("database pools"))


async def _serve_and_stop(steps: _Steps) -> None:
    async with lifespan_module.lifespan(_app(steps)):  # type: ignore[arg-type]
        steps.taken.append("serving")


_STOPPING = [
    "lesson desk stops taking",
    "comment desk stops taking",
    "live conversations",
    "comment desk closed",
    "lesson desk closed",
    "runner stopped",
    "database pools",
]


@pytest.mark.asyncio
async def test_the_database_pools_close_last(monkeypatch: pytest.MonkeyPatch) -> None:
    steps = _Steps()
    _stand_in(monkeypatch, steps)

    await _serve_and_stop(steps)

    assert steps.taken == [
        "default school",
        "cut off",
        "mcp start",
        "comment desk resumed",
        "lesson desk resumed",
        "serving",
        "mcp sessions",
        *_STOPPING,
    ]


@pytest.mark.asyncio
async def test_a_failing_step_does_not_stop_the_ones_after_it(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    steps = _Steps(failing="live conversations")
    _stand_in(monkeypatch, steps)

    with pytest.raises(RuntimeError, match="live conversations failed"):
        await _serve_and_stop(steps)

    assert steps.taken[-len(_STOPPING) :] == _STOPPING


@pytest.mark.asyncio
async def test_the_pools_close_when_starting_up_fails(monkeypatch: pytest.MonkeyPatch) -> None:
    steps = _Steps(failing="cut off")
    _stand_in(monkeypatch, steps)

    with pytest.raises(RuntimeError, match="cut off failed"):
        await _serve_and_stop(steps)

    assert steps.taken == ["default school", "cut off", "database pools"]


@pytest.mark.asyncio
async def test_the_runner_stops_when_the_mcp_sessions_fail_to_start(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    steps = _Steps(failing="mcp start")
    _stand_in(monkeypatch, steps)

    with pytest.raises(RuntimeError, match="mcp start failed"):
        await _serve_and_stop(steps)

    assert steps.taken == ["default school", "cut off", "mcp start", *_STOPPING]
