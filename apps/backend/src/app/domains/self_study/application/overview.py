"""What a teacher sees of public self-study: which lessons were studied, at what band, how far."""

from __future__ import annotations

from typing import Protocol

from app.domains.self_study.application.types import OverviewRow


class OverviewReader(Protocol):
    async def overview(self, limit: int) -> list[OverviewRow]: ...


#: The newest sessions a teacher's list shows.
OVERVIEW_LIMIT = 200


class SelfStudyOverview:
    def __init__(self, reader: OverviewReader) -> None:
        self._reader = reader

    async def __call__(self) -> list[OverviewRow]:
        return await self._reader.overview(OVERVIEW_LIMIT)
