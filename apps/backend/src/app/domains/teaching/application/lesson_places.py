"""Where a lesson sits in the teaching sequence, for domains that name lessons they do not own."""

from __future__ import annotations

import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol


@dataclass(frozen=True)
class LessonPlace:
    title: str
    term: str | None
    week: int


class LessonPlaceReader(Protocol):
    async def places(
        self, lesson_period_ids: Sequence[uuid.UUID]
    ) -> dict[uuid.UUID, LessonPlace]: ...
