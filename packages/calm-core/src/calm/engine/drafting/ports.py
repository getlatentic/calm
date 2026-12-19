"""What drafting reads and writes, as the ports its adapters implement.

No port takes a database session: an adapter is given what it reads and writes through when
it is made, so drafting is the same over a database and over memory.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from calm.drafts.draft import Draft
from calm.json_types import JsonObject
from calm.lesson_plan.session_plan_view import SessionPlanView
from calm.plugins.content_types import ContentTypeDefinition, Level
from calm.specification.specification import ContentSpecification
from calm.versions import VersionHistory


class DraftStore(Protocol):
    def new_id(self) -> str: ...

    async def add(self, draft: Draft) -> None: ...

    async def get(self, draft_id: str, *, for_update: bool) -> Draft | None: ...

    async def save(self, draft: Draft) -> None: ...

    async def commit(self) -> None:
        """Make what was saved readable by others, such as a plugin's tool reading the draft."""
        ...

    async def rollback(self) -> None: ...


class ContentTypes(Protocol):
    """The registered content types, as drafting reads them.

    A lookup that finds nothing raises ``DraftError`` saying what is missing, so the writer is
    told what to do instead.
    """

    async def type(self, slug: str) -> ContentTypeDefinition: ...

    async def retired(self, slug: str) -> bool:
        """Whether the plugin that added the type has been removed: no new drafts of it."""
        ...

    async def drafting_spec(
        self, slug: str, level: Level, generator: str | None
    ) -> ContentSpecification:
        """The spec a new draft is written to: the named generator's, else the default's."""
        ...

    async def revision(self, slug: str, revision: int) -> ContentSpecification: ...

    async def current(self, slug: str) -> ContentSpecification | None:
        """The type's own current spec; ``None`` when it has none."""
        ...

    async def skills_for_writer(self, spec: ContentSpecification) -> list[JsonObject]:
        """The skills the spec pins, each as the writer reads it."""
        ...

    async def provenance(self, definition: ContentTypeDefinition, revision: int) -> JsonObject:
        """The generator whose spec is this revision, as saved content records it."""
        ...

    async def drafted_by_engine(self, definition: ContentTypeDefinition) -> bool:
        """Whether the type's default generator for a class is the engine's."""
        ...


class Lessons(Protocol):
    async def plan(self, plan_version_id: str) -> SessionPlanView | None: ...

    async def note_sections(self, plan_version_id: str) -> dict[str, str]:
        """The lesson's note by plan step: its newest version not rejected; empty when none."""
        ...

    async def concluded(self, plan_version_id: str) -> bool: ...

    async def same_plan(self, plan_version_id: str, other: str) -> bool:
        """Whether the two plan versions are versions of one lesson's plan."""
        ...

    async def current_plan_version(self, session_id: str) -> str | None:
        """The plan version the lesson's materials are made from; none while it has no plan.

        It is the newest approved version, else the newest draft that is not closed.
        """
        ...


@dataclass(frozen=True)
class StoredContent:
    content_id: str
    kind: str
    plan_version_id: str
    manifest: JsonObject
    spec_revision: int | None
    #: The lesson period, for content made from a lesson rather than from a plan version.
    session_id: str | None = None
    #: The version this body is; none where the store keeps no versions.
    version: int | None = None
    #: The parts a draft wrote this version in, by unit ID; none when no draft wrote it.
    parts: JsonObject | None = None


class ContentReader(Protocol):
    async def get(self, content_id: str) -> StoredContent | None:
        """The content as learners see it: its approved version, or its latest while none is."""
        ...

    async def at_version(self, content_id: str, number: int) -> StoredContent | None:
        """The content as it was at one version; none when it has no such version."""
        ...

    async def history(self, content_id: str) -> VersionHistory | None:
        """Every version of the content and the approved one; none when there is no content."""
        ...


class ContentStore(ContentReader, Protocol):
    async def add(
        self,
        *,
        kind: str,
        plan_version_id: str,
        manifest: JsonObject,
        refs: JsonObject,
        made_in: str | None = None,
    ) -> str:
        """Store new content, pending review, as version 1 made in ``made_in``. Returns its ID."""
        ...

    async def replace(
        self,
        content_id: str,
        manifest: JsonObject,
        *,
        based_on: int | None = None,
        made_in: str | None = None,
    ) -> None:
        """Store a new version made from ``based_on``, in the chat ``made_in``, pending review.

        Text that changed nothing is not a version. An approved version stays what learners see
        until the new one is approved.
        """
        ...


class Drawings(Protocol):
    async def problem(self, source: str) -> str | None:
        """Why a drawing will not draw; ``None`` when it draws."""
        ...


class Learners(Protocol):
    """What a writer may read about one learner: the class note to adapt and their state."""

    async def context(self, plan_version_id: str, student_id: str) -> JsonObject:
        """Raise ``DraftError`` when the learner has no work for the lesson or no note to adapt."""
        ...

    async def adapted(self, plan_version_id: str, student_id: str) -> list[str]:
        """The objectives the learner has enough marked work to adapt the class note for."""
        ...


class Destination(Protocol):
    """Where a type's finished draft is saved."""

    async def preview(self, draft: Draft) -> JsonObject:
        """What the draft would save as, from the parts written so far."""
        ...

    async def save(self, draft: Draft, spec: ContentSpecification, generator: JsonObject) -> str:
        """Save the finished draft, recording its generator. Returns what it is saved as."""
        ...
