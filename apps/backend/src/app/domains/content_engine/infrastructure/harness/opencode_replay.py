"""A logged OpenCode step, as the chat events it sent while it ran.

The replay log keeps each step's parts. A chat draws the same events from them as it drew live,
so a replayed run reads like the run did, without waiting for the model.
"""

from __future__ import annotations

from app.domains.content_engine.infrastructure.harness.opencode_feed import (
    finished_tool,
    working_on,
)
from app.domains.content_engine.infrastructure.tap import AgentChatEvent
from app.shared.json_types import JsonObject


def _object(value: object) -> JsonObject:
    return {str(key): item for key, item in value.items()} if isinstance(value, dict) else {}


def chat_events(parts: object) -> list[AgentChatEvent]:
    """The events of one step: its reasoning, its text and its tool calls, in the order logged."""
    events: list[AgentChatEvent] = []
    for part in parts if isinstance(parts, list) else []:
        found = _object(part)
        kind, part_id = found.get("type"), str(found.get("id"))
        text = str(found.get("text") or "").strip()
        if kind == "reasoning" and text:
            events.append(AgentChatEvent("thinking", {"part_id": part_id, "text": text}))
        elif kind == "text" and text:
            events.append(AgentChatEvent("agent_text", {"part_id": part_id, "text": text}))
        elif kind == "tool" and (done := finished_tool(found)) is not None:
            events.append(AgentChatEvent("working_on", working_on(found)))
            events.append(AgentChatEvent("tool", done))
    return events
