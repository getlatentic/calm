"""Drafts and content kept in memory, for drafting with no database."""

from __future__ import annotations

import copy
import itertools

from calm.drafts.draft import Draft
from calm.engine.drafting.ports import StoredContent
from calm.json_types import JsonObject
from calm.versions import MaterialVersion, VersionHistory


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
    """Saved content by its ID with every version of it, and the refs it was saved with.

    Each item is read at its latest version; ``approved`` names the version approved, by item.
    """

    def __init__(self) -> None:
        self.saved: dict[str, StoredContent] = {}
        self.refs: dict[str, JsonObject] = {}
        #: Each item's versions, oldest first, with the body each one is.
        self.versions: dict[str, list[tuple[MaterialVersion, StoredContent]]] = {}
        self.approved: dict[str, int] = {}
        self._ids = itertools.count(1)

    async def get(self, content_id: str) -> StoredContent | None:
        return self.saved.get(content_id)

    async def at_version(self, content_id: str, number: int) -> StoredContent | None:
        found = [
            stored
            for version, stored in self.versions.get(content_id, [])
            if version.number == number
        ]
        return found[0] if found else None

    async def history(self, content_id: str) -> VersionHistory | None:
        if content_id not in self.versions:
            return None
        return VersionHistory(
            tuple(version for version, _ in self.versions[content_id]),
            self.approved.get(content_id),
        )

    async def add(  # noqa: PLR0913  (what is stored, and the chat it was made in)
        self,
        *,
        kind: str,
        plan_version_id: str,
        manifest: JsonObject,
        refs: JsonObject,
        made_in: str | None = None,
    ) -> str:
        content_id = f"content-{next(self._ids)}"
        revision = refs.get("specification")
        stored = StoredContent(
            content_id=content_id,
            kind=kind,
            plan_version_id=plan_version_id,
            manifest=copy.deepcopy(manifest),
            spec_revision=_revision_of(revision),
            version=1,
        )
        self.saved[content_id] = stored
        self.versions[content_id] = [(MaterialVersion(1, None, None, chat_id=made_in), stored)]
        self.refs[content_id] = copy.deepcopy(refs)
        return content_id

    async def replace(
        self,
        content_id: str,
        manifest: JsonObject,
        *,
        based_on: int | None = None,
        made_in: str | None = None,
    ) -> None:
        stored = self.saved.get(content_id)
        if stored is None:
            raise KeyError(f"there is no content {content_id!r} to replace")
        number = len(self.versions[content_id]) + 1
        base_number = number - 1 if based_on is None else based_on
        base = await self.at_version(content_id, base_number)
        if base is not None and base.manifest == manifest:
            return
        new = StoredContent(
            content_id=content_id,
            kind=stored.kind,
            plan_version_id=stored.plan_version_id,
            manifest=copy.deepcopy(manifest),
            spec_revision=stored.spec_revision,
            session_id=stored.session_id,
            version=number,
        )
        made = MaterialVersion(number, base_number, None, chat_id=made_in)
        self.versions[content_id].append((made, new))
        self.saved[content_id] = new


def _revision_of(reference: object) -> int | None:
    """The spec revision a content's refs name, from ``specification_ref``."""
    revision = reference.get("revision") if isinstance(reference, dict) else None
    return revision if isinstance(revision, int) else None
