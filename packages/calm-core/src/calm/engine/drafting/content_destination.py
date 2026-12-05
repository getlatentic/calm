"""Save a finished draft as content made from a plan version, pending the teacher's review."""

from __future__ import annotations

from collections.abc import Awaitable, Callable

from calm.drafts.draft import Draft, DraftError
from calm.engine.drafting.ports import ContentStore
from calm.json_types import JsonObject
from calm.specification.specification import (
    ContentSpecification,
    specification_ref,
)

#: What a finished draft must satisfy to be saved, as the lines it still needs to fix.
Check = Callable[[Draft], Awaitable[list[str]]]
#: The fields a type's plugin adds to its saved content, such as a deck's cover.
Additions = Callable[[Draft, ContentSpecification], Awaitable[JsonObject]]


class ContentDestination:
    """Engine types: the draft's sections are the content, stored as they were written."""

    def __init__(self, content: ContentStore, additions: Additions | None = None) -> None:
        """``additions`` are the fields the draft's plugin adds when the content is saved."""
        self._content = content
        self._additions = additions

    async def preview(self, draft: Draft) -> JsonObject:
        return {"content_type": draft.type, "sections": draft.sections()}

    async def save(self, draft: Draft, spec: ContentSpecification, generator: JsonObject) -> str:
        if draft.plan_version_id is None:
            raise DraftError(f"{draft.type} is made from a plan version")
        manifest: JsonObject = {
            "content_type": draft.type,
            "plan_version_id": draft.plan_version_id,
            "unit": draft.unit.value,
            "sections": draft.sections(),
        }
        if self._additions is not None:
            manifest = {**manifest, **await self._additions(draft, spec)}
        if draft.saved_as is not None:
            await self._content.replace(
                draft.saved_as, manifest, based_on=draft.based_on, made_in=draft.made_in
            )
            return draft.saved_as
        return await self._content.add(
            kind=draft.kind,
            plan_version_id=draft.plan_version_id,
            manifest=manifest,
            refs={
                **specification_ref(spec),
                "origin": "generated",
                "generator": generator,
                "engine": {"draft_id": draft.draft_id},
            },
            made_in=draft.made_in,
        )
