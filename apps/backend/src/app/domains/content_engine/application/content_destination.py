"""Save a finished draft as content made from a plan version, pending the teacher's review."""

from __future__ import annotations

from collections.abc import Awaitable, Callable, Mapping

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.specification import (
    ContentSpecification,
    specification_ref,
)
from app.domains.content_engine.application.drafting_ports import ContentStore
from app.domains.content_engine.domain.draft import Draft, DraftError
from app.shared.json_types import JsonObject

#: What a draft of one type must satisfy to be saved, as the lines it still needs to fix.
Check = Callable[[AsyncSession, Draft], Awaitable[list[str]]]
#: What the app adds to a type's saved content because it knows it, such as a deck's cover.
Extras = Callable[[AsyncSession, Draft], Awaitable[JsonObject]]


class ContentDestination:
    """Engine types: the draft's sections are the content, stored as they were written."""

    def __init__(
        self,
        content: ContentStore,
        checks: Mapping[str, Check] | None = None,
        extras: Mapping[str, Extras] | None = None,
    ) -> None:
        """Both are by type slug: what a draft must satisfy, and what the app adds to it."""
        self._content = content
        self._checks = checks or {}
        self._extras = extras or {}

    async def issues(self, db: AsyncSession, draft: Draft) -> list[str]:
        check = self._checks.get(draft.type)
        return await check(db, draft) if check is not None else []

    def preview(self, draft: Draft) -> JsonObject:
        return {"content_type": draft.type, "sections": draft.sections()}

    async def save(
        self, db: AsyncSession, draft: Draft, spec: ContentSpecification, generator: JsonObject
    ) -> str:
        if draft.plan_version_id is None:
            raise DraftError(f"{draft.type} is made from a plan version")
        manifest: JsonObject = {
            "content_type": draft.type,
            "plan_version_id": draft.plan_version_id,
            "unit": draft.unit.value,
            "sections": draft.sections(),
        }
        if (extras := self._extras.get(draft.type)) is not None:
            manifest = {**manifest, **await extras(db, draft)}
        if draft.saved_as is not None:
            await self._content.replace(db, draft.saved_as, manifest)
            return draft.saved_as
        return await self._content.add(
            db,
            kind=draft.kind,
            plan_version_id=draft.plan_version_id,
            manifest=manifest,
            refs={
                **specification_ref(spec),
                "origin": "generated",
                "generator": generator,
                "engine": {"draft_id": draft.draft_id},
            },
        )
