"""How a piece of content was made, as the chat the teacher would have watched.

Each writing and revision is the agent's chat events, taken from the replay log. Each piece of
feedback is the teacher's message. A run made before model calls were logged has no events.
"""

from __future__ import annotations

from collections.abc import Mapping, Sequence

from app.domains.content.application.replay_timeline import ReplayStep
from app.domains.content_engine.infrastructure.harness.opencode_replay import chat_events
from app.domains.content_engine.infrastructure.tap import AgentChatEvent
from app.shared.json_types import JsonObject

_UNLOGGED = "This was made before its model calls were logged, so its steps cannot be shown."


def _run_events(step: ReplayStep, parts: Mapping[str, Sequence[object]]) -> list[AgentChatEvent]:
    logged = parts.get(step.run.correlation_id, []) if step.run else []
    events = [event for call in logged for event in chat_events(call)]
    if not events:
        return [AgentChatEvent("turn_done", {"summary": _UNLOGGED, "changed": True})]
    done: JsonObject = {"changed": True}
    if step.detail:
        done["summary"] = step.detail
    return [AgentChatEvent("status", {"working": True}), *events, AgentChatEvent("turn_done", done)]


def replay_chat(
    steps: Sequence[ReplayStep], parts: Mapping[str, Sequence[object]]
) -> list[AgentChatEvent]:
    """The chat events of every writing, revision and piece of feedback, oldest first."""
    events: list[AgentChatEvent] = []
    for step in steps:
        if step.kind == "feedback":
            events.append(AgentChatEvent("user_message", {"text": step.detail}))
        elif step.kind in ("written", "revised"):
            events += _run_events(step, parts)
    return events
