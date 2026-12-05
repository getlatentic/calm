"""What a teacher sees of public self-study: which lessons were studied, and how far."""

from __future__ import annotations

import uuid
from typing import Protocol

from app.domains.self_study.application.types import OverviewRow


class OverviewReader(Protocol):
    async def overview(self, limit: int, taught_by: uuid.UUID | None) -> list[OverviewRow]: ...


#: The newest sessions a teacher's list shows.
OVERVIEW_LIMIT = 200


class SelfStudyOverview:
    def __init__(self, reader: OverviewReader) -> None:
        self._reader = reader

    async def __call__(self, taught_by: uuid.UUID | None) -> list[OverviewRow]:
        """The sessions of the lessons ``taught_by`` teaches; every session when it is None."""
        return await self._reader.overview(OVERVIEW_LIMIT, taught_by)
