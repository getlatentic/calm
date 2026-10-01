"""What the agent is doing, as lines a page can show while the work has no chat yet.

A lesson plan's chat exists once the plan does. Until then the page follows the work through a
progress channel, which the job's process writes and the API reads, as other jobs' progress is.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass

from app.domains.content_engine.infrastructure.tap import ChatEvent
from app.infra import progress
from app.shared.json_types import JsonObject

_SHOWN_CHARACTERS = 280
_TOOLS = {
    "start_draft": "Opened the draft",
    "add_part": "Wrote a part",
    "revise_part": "Corrected a part",
    "read_draft": "Read the draft",
    "submit_draft": "Saved the plan",
    "skill": "Loaded a skill",
    "read": "Read a reference",
}


def line_of(event: ChatEvent) -> str | None:
    """The line an event shows, or nothing for one a page does not follow."""
    if event.kind == "agent_text":
        return str(event.data.get("text") or "").strip()[:_SHOWN_CHARACTERS] or None
    if event.kind != "tool":
        return None
    tool = str(event.data.get("tool"))
    said = _TOOLS.get(tool, f"Used {tool}")
    unit = event.data.get("unit_id")
    return f"{said}: {unit}" if isinstance(unit, str) else said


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
