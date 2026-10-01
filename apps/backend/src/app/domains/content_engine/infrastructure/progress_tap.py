"""What the agent is doing, as steps a page can show while the work has no chat yet.

A lesson plan's chat exists once the plan does. Until then the page follows the work through a
progress channel, which the job's process writes and the API reads, as other jobs' progress is.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass

from app.domains.content_engine.infrastructure.tap import ChatEvent
from app.infra import progress
from app.shared.json_types import JsonObject

_LESSON_UNIT = "lesson"
_STEPS = {
    "start_draft": "Opened the draft",
    "read_draft": "Read the draft back",
    "submit_draft": "Saved the plan",
    "skill": "Read the writing guidance",
    "read": "Read a guidance file",
}
_PARTS = {"add_part": "Wrote", "revise_part": "Corrected"}


def line_of(event: ChatEvent) -> str | None:
    """The step an event shows. The agent's own words are in the chat, which opens with the plan."""
    if event.kind != "tool":
        return None
    tool = str(event.data.get("tool"))
    if tool in _PARTS:
        part = (
            "the lesson's own part"
            if event.data.get("unit_id") == _LESSON_UNIT
            else "an objective's part"
        )
        return f"{_PARTS[tool]} {part}"
    return _STEPS.get(tool, f"Used {tool}")


@dataclass(frozen=True)
class ProgressTap:
    channel: str

    async def emit(self, event: ChatEvent) -> None:
        if (line := line_of(event)) is not None:
            await self._publish({"kind": event.kind, "text": line})

    async def start(self) -> None:
        await self._publish({"kind": "start", "text": "Started"})

    async def _publish(self, payload: JsonObject) -> None:
        await asyncio.to_thread(progress.publish, self.channel, payload)
