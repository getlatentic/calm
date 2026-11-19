"""Drafts and content kept in memory, for drafting with no database."""

from __future__ import annotations

import copy
import itertools

from calm.drafts.draft import Draft
from calm.engine.drafting.ports import StoredContent
from calm.json_types import JsonObject


class InMemoryDraftStore:
    """Each draft by its ID, for as long as the store lives.

    ``get`` answers a copy, so a draft changed and not saved is not changed in the store, as
    with a database. What is saved is readable at once, so ``commit`` and ``rollback`` have
    nothing to do.
    """

    def __init__(self) -> None:
        self._drafts: dict[str, Draft] = {}
        self._ids = itertools.count(1)

    def new_id(self) -> str:
        return f"draft-{next(self._ids)}"

    async def add(self, draft: Draft) -> None:
        self._drafts[draft.draft_id] = copy.deepcopy(draft)

    async def get(self, draft_id: str, *, for_update: bool) -> Draft | None:
        found = self._drafts.get(draft_id)
        return copy.deepcopy(found) if found is not None else None

    async def save(self, draft: Draft) -> None:
        if draft.draft_id not in self._drafts:
            raise KeyError(f"there is no draft {draft.draft_id!r} to save")
        self._drafts[draft.draft_id] = copy.deepcopy(draft)

    async def commit(self) -> None:
        return None

    async def rollback(self) -> None:
        return None


class InMemoryContentStore:
    """Saved content by its ID, each at its latest version, with the refs it was saved with."""

    def __init__(self) -> None:
        self.saved: dict[str, StoredContent] = {}
        self.refs: dict[str, JsonObject] = {}
        self._ids = itertools.count(1)

    async def get(self, content_id: str) -> StoredContent | None:
        return self.saved.get(content_id)

    async def add(
        self, *, kind: str, plan_version_id: str, manifest: JsonObject, refs: JsonObject
    ) -> str:
        content_id = f"content-{next(self._ids)}"
        revision = refs.get("specification")
        self.saved[content_id] = StoredContent(
            content_id=content_id,
            kind=kind,
            plan_version_id=plan_version_id,
            manifest=copy.deepcopy(manifest),
            spec_revision=_revision_of(revision),
        )
        self.refs[content_id] = copy.deepcopy(refs)
        return content_id

    async def replace(self, content_id: str, manifest: JsonObject) -> None:
        stored = self.saved.get(content_id)
        if stored is None:
            raise KeyError(f"there is no content {content_id!r} to replace")
        self.saved[content_id] = StoredContent(
            content_id=content_id,
            kind=stored.kind,
            plan_version_id=stored.plan_version_id,
            manifest=copy.deepcopy(manifest),
            spec_revision=stored.spec_revision,
            session_id=stored.session_id,
        )


def _revision_of(reference: object) -> int | None:
    """The spec revision a content's refs name, from ``specification_ref``."""
    revision = reference.get("revision") if isinstance(reference, dict) else None
    return revision if isinstance(revision, int) else None
