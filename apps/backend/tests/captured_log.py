"""A generation log that keeps each call as the row ``generation_events`` would hold."""

from __future__ import annotations

from collections.abc import Sequence
from typing import Any

from calm.generation_log import Generation, GenerationLog

from app.domains.generation_log.infrastructure.event_sink import event_fields


class CapturedEvents:
    def __init__(self) -> None:
        self.events: list[dict[str, Any]] = []

    def write(self, generation: Generation) -> None:
        self.events.append(event_fields(generation))

    def write_all(self, generations: Sequence[Generation]) -> None:
        self.events.extend(event_fields(generation) for generation in generations)


def captured_log() -> tuple[GenerationLog, CapturedEvents]:
    """A log, and the rows it has written so far."""
    sink = CapturedEvents()
    return GenerationLog(sink), sink
