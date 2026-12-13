"""One model call as it is recorded, and the sink each record is written to."""

from __future__ import annotations

import asyncio
import json
import logging
import threading
from collections.abc import Sequence
from dataclasses import asdict, dataclass
from pathlib import Path
from typing import Any, Protocol

from calm.generation_log.spend import count

logger = logging.getLogger(__name__)

_MAX_DEPTH = 6


def jsonable(value: Any, depth: int = 0) -> Any:
    """Coerce model inputs and outputs into a JSON-serialisable structure."""
    if depth > _MAX_DEPTH:
        return str(value)
    if value is None or isinstance(value, (bool, int, float, str)):
        return value
    if isinstance(value, dict):
        return {str(key): jsonable(item, depth + 1) for key, item in value.items()}
    if isinstance(value, (list, tuple)):
        return [jsonable(item, depth + 1) for item in value]
    return str(value)


@dataclass(frozen=True)
class Generation:
    """One model call as the generation log keeps it."""

    model: str
    tags: dict[str, Any]
    request: dict[str, Any]
    response: dict[str, Any]
    duration_ms: float | None
    token_usage: dict[str, Any] | None


class GenerationSink(Protocol):
    """Where recorded calls are written: a file, a table, a test's list."""

    def write(self, generation: Generation) -> None: ...

    def write_all(self, generations: Sequence[Generation]) -> None: ...


class JsonLinesSink:
    """Appends each call to a file, one JSON object per line."""

    def __init__(self, path: Path) -> None:
        self._path = path
        self._lock = threading.Lock()

    def write(self, generation: Generation) -> None:
        self.write_all([generation])

    def write_all(self, generations: Sequence[Generation]) -> None:
        lines = "".join(
            json.dumps(jsonable(asdict(generation)), ensure_ascii=False) + "\n"
            for generation in generations
        )
        with self._lock, self._path.open("a", encoding="utf-8") as file:
            file.write(lines)


class GenerationLog:
    """Counts each call's tokens and writes it to the sink.

    A failure to write is logged and swallowed: logging must never break generation.
    """

    def __init__(self, sink: GenerationSink) -> None:
        self._sink = sink

    def record(self, generation: Generation) -> None:
        count(generation.token_usage)
        try:
            self._sink.write(generation)
        except Exception:  # noqa: BLE001 - generation logging must never break generation
            logger.warning("generation log: failed to write a generation", exc_info=True)

    def record_all(self, generations: Sequence[Generation]) -> None:
        """Record the calls of one run in a single write."""
        self._count(generations)
        try:
            self._sink.write_all(generations)
        except Exception:  # noqa: BLE001 - generation logging must never break generation
            logger.warning(
                "generation log: failed to write %d generations", len(generations), exc_info=True
            )

    async def record_all_off_loop(self, generations: Sequence[Generation]) -> None:
        """``record_all`` for async code: the sink writes on a worker thread, not the event loop.

        Tokens are counted here, on the loop, since the block's spend is shared by its tasks.
        """
        self._count(generations)
        try:
            await asyncio.to_thread(self._sink.write_all, list(generations))
        except Exception:  # noqa: BLE001 - generation logging must never break generation
            logger.warning(
                "generation log: failed to write %d generations", len(generations), exc_info=True
            )

    @staticmethod
    def _count(generations: Sequence[Generation]) -> None:
        for generation in generations:
            count(generation.token_usage)
