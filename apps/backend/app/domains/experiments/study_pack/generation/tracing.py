"""Capture what agentic loops actually did so a run's behaviour is readable.

The blind rounds showed the reading agents skipping material (one of ten worked
examples kept on `t3-w02`) — but nothing recorded which lines they read, so the
failure could only be inferred from its output. A trace sink makes the loop
inspectable: each agent call records its trajectory (thoughts, tool calls,
observations), and persistence writes them beside the run they explain.
"""

from __future__ import annotations

import json
from typing import Any

_SINK: list[dict[str, Any]] | None = None


def start_capture() -> None:
    global _SINK  # noqa: PLW0603 — one harness process, one capture window
    _SINK = []


def drain() -> list[dict[str, Any]]:
    global _SINK  # noqa: PLW0603
    entries, _SINK = _SINK or [], None
    return entries


def record(entry: dict[str, Any]) -> None:
    """No-op unless a capture window is open (prod paths never open one)."""
    if _SINK is not None:
        _SINK.append(json.loads(json.dumps(entry, default=str)))


# ReActV2 does NOT raise on a failed turn: it catches AdapterParseError, breaks, and
# returns a Prediction carrying only ``termination_reason``. The composing tools write
# into the draft as they go, so a truncated loop still yields a section — a silently
# short one. Anything but a submit means the loop gave up.
COMPLETED = ("submit", "forced_submit")


def termination_of(result: Any) -> str:
    """Why the agent loop stopped. ``submit`` means it finished on purpose."""
    return getattr(result, "termination_reason", "") or "n/a"


def trajectory_of(result: Any) -> Any:
    """The loop's step record, whatever the engine calls it."""
    return getattr(result, "trajectory", None) or getattr(result, "history", None)
