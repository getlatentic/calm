"""A writer that plays back a run that was recorded, instead of calling a model.

It writes the parts of the recording through the draft's own tools, so the draft checks them and
saves them as it does a model's, and it tells the chat what the recorded agent did, at the pace a
person can follow. Used to show the app without waiting on a model.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
from typing import Protocol

from mcp import Client

from app.domains.content_engine.infrastructure.engine import EngineRefusedError, tool_json
from app.domains.content_engine.infrastructure.tap import AgentChatEvent, emit
from app.shared.json_types import JsonObject

#: Seconds between two events of the chat; a recording is never played over longer than LONGEST.
PACE = 0.35
LONGEST = 40.0


@dataclass(frozen=True)
class Recording:
    """A finished run: the part it wrote for each unit, and what the chat heard of it."""

    parts: dict[str, JsonObject]
    events: list[AgentChatEvent]


class Recordings(Protocol):
    async def find(
        self, type_slug: str, unit_ids: list[str], student_id: str | None
    ) -> Recording | None:
        """The newest recording of this type that wrote a part for every one of the units.

        A learner's recording is the learner's own; with no learner it is the class's.
        """
        ...


class ReplayWriter:
    def __init__(
        self, recordings: Recordings, *, pace: float = PACE, longest: float = LONGEST
    ) -> None:
        self._recordings = recordings
        self._pace = pace
        self._longest = longest

    async def write(
        self, client: Client, draft: JsonObject, lesson: JsonObject, *, feedback: str
    ) -> str:
        units = [unit for unit in _units(draft)]
        student_id = draft.get("student_id")
        recording = await self._recordings.find(
            str(draft["type"]),
            [str(unit["unit_id"]) for unit in units],
            str(student_id) if student_id else None,
        )
        if recording is None:
            raise EngineRefusedError("there is no recorded run of this material to play back")
        await self._tell(recording.events)
        for unit in units:
            if unit.get("has_part"):
                continue
            unit_id = str(unit["unit_id"])
            await tool_json(
                client,
                "add_part",
                {
                    "draft_id": draft["draft_id"],
                    "unit_id": unit_id,
                    "part": recording.parts[unit_id],
                },
            )
        return "Played back a recorded run."

    async def _tell(self, events: list[AgentChatEvent]) -> None:
        """What the recorded agent did, spread over at most `longest` seconds."""
        gap = min(self._pace, self._longest / len(events)) if events else 0.0
        for event in events:
            await emit(event.kind, event.data)
            await asyncio.sleep(gap)


def _units(draft: JsonObject) -> list[JsonObject]:
    units = draft.get("units")
    return [unit for unit in units if isinstance(unit, dict)] if isinstance(units, list) else []
