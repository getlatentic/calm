"""The tools of the app's own server that store a finished draft where the product keeps its kind.

A plugin names one under ``saves``. The engine calls it as the app, with the draft's ID: to
preview what the draft would save as, or to save it with the generator that wrote it.
"""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Mapping

from calm.drafts.draft import Draft, DraftError
from calm.json_types import JsonObject
from calm.specification.specification import ContentSpecification
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.application.drafting_ports import Destination, Drafts

#: The spec a draft was written with, by its type and spec revision.
SpecOf = Callable[[AsyncSession, str, int], Awaitable[ContentSpecification]]


class SaveTools:
    def __init__(self, drafts: Drafts, spec_of: SpecOf, saves: Mapping[str, Destination]) -> None:
        self._drafts = drafts
        self._spec_of = spec_of
        self._saves = saves

    @property
    def names(self) -> list[str]:
        return sorted(self._saves)

    async def preview(self, db: AsyncSession, *, tool: str, draft_id: str) -> JsonObject:
        destination, draft = await self._of(db, tool, draft_id)
        return await destination.preview(db, draft)

    async def save(
        self, db: AsyncSession, *, tool: str, draft_id: str, generator: JsonObject
    ) -> str:
        destination, draft = await self._of(db, tool, draft_id)
        spec = await self._spec_of(db, draft.type, draft.spec_revision)
        return await destination.save(db, draft, spec, generator)

    async def _of(self, db: AsyncSession, tool: str, draft_id: str) -> tuple[Destination, Draft]:
        destination = self._saves.get(tool)
        if destination is None:
            raise DraftError(f"there is no saving tool {tool!r}")
        draft = await self._drafts.get(db, draft_id, for_update=False)
        if draft is None:
            raise DraftError(f"there is no draft {draft_id!r}")
        return destination, draft
