"""What an OpenCode session is made of: the model it calls, and the step log of a run.

The steps are read from the server's event stream (see ``opencode_events``), not listed from
the session afterwards.
"""

from __future__ import annotations

import json
import logging
from collections.abc import AsyncIterator
from dataclasses import dataclass, field

from calm.json_types import JsonObject
from calm_dspy.models.records import recorded

from app.domains.content_engine.infrastructure.harness.opencode_feed import Feed

_LOG = logging.getLogger(__name__)

#: A run is bounded by its step limit and each model call's own timeout, not by this.
RUN_TIMEOUT_SECONDS = 3600.0
#: The tool an agent gives its structured answer through.
ANSWER_TOOL = "StructuredOutput"


@dataclass(frozen=True)
class Model:
    """The generator on its OpenAI-compatible endpoint, as OpenCode's provider sees it."""

    id: str
    base_url: str
    key: str

    def provider(self, forced_tool: str | None = None) -> JsonObject:
        """The provider OpenCode calls; with ``forced_tool``, every call must call that tool.

        OpenCode sends no ``tool_choice`` of its own, and a model left to choose may write its
        answer as prose, which costs a second run to ask for it again.
        """
        options: JsonObject = {"baseURL": self.base_url, "apiKey": "{env:ENGINE_MODEL_KEY}"}
        known = recorded(f"openai/{self.id}")
        # OpenCode sends an agent's temperature only to a model that declares it takes one.
        model: JsonObject = {"name": self.id, "tool_call": True, "temperature": True}
        sent: JsonObject = dict(known.opencode_options) if known else {}
        if forced_tool is not None:
            sent["tool_choice"] = {"type": "function", "function": {"name": forced_tool}}
        if sent:
            model["options"] = sent
        return {
            "npm": "@ai-sdk/openai-compatible",
            "name": "Engine generator",
            "options": options,
            "models": {self.id: model},
        }


@dataclass
class Steps:
    """Each assistant message of one session as last updated, with its parts."""

    session_id: str
    messages: dict[str, JsonObject] = field(default_factory=dict)
    parts: dict[str, dict[str, JsonObject]] = field(default_factory=dict)

    def take(self, event: JsonObject) -> bool:
        """Keep what ``event`` says about the session; true once the session is idle."""
        kind, properties = event.get("type"), event.get("properties")
        if not isinstance(properties, dict) or properties.get("sessionID") != self.session_id:
            return False
        info, part = properties.get("info"), properties.get("part")
        if kind == "message.updated" and isinstance(info, dict) and info.get("role") == "assistant":
            self.messages[str(info.get("id"))] = info
        if kind == "message.part.updated" and isinstance(part, dict):
            self.parts.setdefault(str(part.get("messageID")), {})[str(part.get("id"))] = part
        status = properties.get("status")
        return (
            kind == "session.status" and isinstance(status, dict) and status.get("type") == "idle"
        )

    def each(self) -> list[JsonObject]:
        """Every step in order, as ``{"info", "parts"}``."""
        return [
            {"info": info, "parts": list(self.parts.get(message_id, {}).values())}
            for message_id, info in sorted(self.messages.items())
        ]


async def read_events(lines: AsyncIterator[str]) -> AsyncIterator[JsonObject]:
    async for line in lines:
        if line.startswith("data:"):
            event = json.loads(line.removeprefix("data:"))
            if isinstance(event, dict):
                yield event


class EventsEndedError(RuntimeError):
    """The server closed its event stream before the run it was reporting went idle."""


async def until_idle(
    events: AsyncIterator[JsonObject], steps: Steps, feed: Feed | None = None
) -> bool:
    """Take events until the session goes idle; false when the events ended before that."""
    async for event in events:
        if feed is not None:
            try:
                await feed.take(event)
            except Exception:  # noqa: BLE001  (a chat that cannot be told never stops the agent)
                _LOG.warning("a chat could not be told of the agent's work", exc_info=True)
                feed = None
        if steps.take(event):
            return True
    return False
