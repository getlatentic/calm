"""Start, fill, read and submit drafts: the use cases behind the MCP tools.

Every refusal is a ``DraftError`` whose message tells the writer what to do instead, because
the writer is often a model that can act on it.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.parts import PartSchema
from app.domains.artefacts.core.domain.specification import (
    ContentSpecification,
    specification_ref,
)
from app.domains.content.application.catalogue import ContentCatalogue
from app.domains.content.application.errors import ContentError
from app.domains.content.domain.types import ContentTypeDefinition, Engine
from app.domains.content_engine.application.drafting_ports import (
    ContentStore,
    Drafts,
    Lessons,
    StoredContent,
)
from app.domains.content_engine.domain.draft import Draft, DraftError, parts_of
from app.domains.content_engine.domain.lesson import lesson_material, lesson_units
from app.shared.json_types import JsonObject
from app.shared.readers import reader_for
from app.shared.session_plan_view import SessionPlanView


@dataclass(frozen=True)
class DraftView:
    """A draft as a writer reads it: what to write, for which units, and what is in so far."""

    draft: Draft
    spec: ContentSpecification
    brief: JsonObject

    def as_json(self) -> JsonObject:
        schema = _schema(self.spec)
        return {
            "draft_id": self.draft.draft_id,
            "type": self.draft.type,
            "plan_version_id": self.draft.plan_version_id,
            "status": self.draft.status.value,
            "content_id": self.draft.content_id,
            "brief": self.brief,
            "unit": self.draft.unit.value,
            "units": [
                {
                    "unit_id": unit.unit_id,
                    "label": unit.label,
                    "has_part": unit.unit_id in self.draft.parts,
                }
                for unit in self.draft.units
            ],
            "missing": self.draft.missing(),
            "parts": self.draft.parts,
            "part_schema": schema.json_schema(),
        }


def _schema(spec: ContentSpecification) -> PartSchema:
    if spec.parts is None:
        raise DraftError(f"{spec.kind} has no part schema, so the engine cannot build it")
    return spec.parts


class DraftingService:
    def __init__(
        self,
        *,
        catalogue: ContentCatalogue,
        drafts: Drafts,
        lessons: Lessons,
        content: ContentStore,
    ) -> None:
        self._catalogue = catalogue
        self._drafts = drafts
        self._lessons = lessons
        self._content = content

    async def start(
        self,
        db: AsyncSession,
        *,
        type: str,
        plan_version_id: str,
        created_by: str,
        content_id: str | None = None,
    ) -> DraftView:
        """Open a draft of ``type`` for the lesson, or of existing content to revise it."""
        definition = await self._engine_type(db, type)
        plan = await self._open_plan(db, plan_version_id)
        revising = await self._revising(db, definition, plan_version_id, content_id)
        spec = await self._spec(db, definition, revising.spec_revision if revising else None)
        assert spec.unit is not None
        units = lesson_units(plan, spec.unit)
        if not units:
            raise DraftError(f"the lesson has no {spec.unit.value.replace('_', ' ')}s to write for")
        draft = Draft(
            draft_id=self._drafts.new_id(),
            type=definition.slug,
            kind=definition.kind,
            spec_revision=spec.revision,
            plan_version_id=plan_version_id,
            unit=spec.unit,
            units=units,
            content_id=content_id,
            created_by=created_by,
        )
        if revising is not None:
            known = set(draft.unit_ids())
            draft.parts = {k: v for k, v in parts_of(revising.manifest).items() if k in known}
        await self._drafts.add(db, draft)
        await db.commit()
        return _view(draft, spec, plan)

    async def put(
        self,
        db: AsyncSession,
        *,
        draft_id: str,
        unit_id: str,
        part: object,
        replace: bool,
        by: str,
    ) -> JsonObject:
        """Add a unit's part, or replace it. Returns the part as stored."""
        draft = await self._own_draft(db, draft_id, by, for_update=True)
        spec = await self._draft_spec(db, draft)
        stored = draft.put(unit_id, part, _schema(spec), replace=replace)
        await self._drafts.save(db, draft)
        await db.commit()
        return stored

    async def read(self, db: AsyncSession, *, draft_id: str, by: str) -> DraftView:
        draft = await self._own_draft(db, draft_id, by, for_update=False)
        spec = await self._draft_spec(db, draft)
        return _view(draft, spec, await self._plan(db, draft.plan_version_id))

    async def submit(self, db: AsyncSession, *, draft_id: str, by: str) -> str:
        """Store the draft as content, pending the teacher's review. Returns the content ID."""
        draft = await self._own_draft(db, draft_id, by, for_update=True)
        await self._open_plan(db, draft.plan_version_id)
        manifest = draft.submit()
        if draft.content_id is not None:
            await self._content.replace(db, draft.content_id, manifest)
        else:
            spec = await self._draft_spec(db, draft)
            draft.content_id = await self._content.add(
                db,
                kind=draft.kind,
                plan_version_id=draft.plan_version_id,
                manifest=manifest,
                refs={
                    **specification_ref(spec),
                    "origin": "generated",
                    "engine": {"draft_id": draft.draft_id},
                },
            )
        await self._drafts.save(db, draft)
        await db.commit()
        return draft.content_id

    async def lesson(self, db: AsyncSession, plan_version_id: str) -> JsonObject:
        """What a writer may read about the lesson."""
        plan = await self._plan(db, plan_version_id)
        note = await self._lessons.approved_note_sections(db, plan_version_id)
        return lesson_material(plan, note)

    async def _engine_type(self, db: AsyncSession, slug: str) -> ContentTypeDefinition:
        try:
            definition = await self._catalogue.type(db, slug)
        except ContentError as error:
            raise DraftError(f"there is no content type {slug!r}") from error
        if definition.engine is not Engine.MCP:
            raise DraftError(f"{slug} has a generator of its own; the engine builds engine types")
        return definition

    async def _spec(
        self, db: AsyncSession, definition: ContentTypeDefinition, revision: int | None
    ) -> ContentSpecification:
        try:
            if revision is None:
                return await self._catalogue.current(db, definition.slug)
            return await self._catalogue.revision(db, definition.slug, revision)
        except ContentError as error:
            raise DraftError(error.detail) from error

    async def _draft_spec(self, db: AsyncSession, draft: Draft) -> ContentSpecification:
        return await self._spec(db, await self._engine_type(db, draft.type), draft.spec_revision)

    async def _revising(
        self,
        db: AsyncSession,
        definition: ContentTypeDefinition,
        plan_version_id: str,
        content_id: str | None,
    ) -> StoredContent | None:
        if content_id is None:
            return None
        stored = await self._content.get(db, content_id)
        if stored is None or stored.kind != definition.kind:
            raise DraftError(f"there is no {definition.slug} {content_id!r} to revise")
        if stored.plan_version_id != plan_version_id:
            raise DraftError(f"{content_id} belongs to plan version {stored.plan_version_id}")
        return stored

    async def _plan(self, db: AsyncSession, plan_version_id: str) -> SessionPlanView:
        plan = await self._lessons.plan(db, plan_version_id)
        if plan is None:
            raise DraftError(f"there is no plan version {plan_version_id!r}")
        return plan

    async def _open_plan(self, db: AsyncSession, plan_version_id: str) -> SessionPlanView:
        plan = await self._plan(db, plan_version_id)
        if await self._lessons.concluded(db, plan_version_id):
            raise DraftError("the lesson's study has concluded, so its content cannot change")
        return plan

    async def _own_draft(
        self, db: AsyncSession, draft_id: str, by: str, *, for_update: bool
    ) -> Draft:
        draft = await self._drafts.get(db, draft_id, for_update=for_update)
        if draft is None or draft.created_by != by:
            raise DraftError(f"there is no draft {draft_id!r} of yours")
        return draft


def _view(draft: Draft, spec: ContentSpecification, plan: SessionPlanView) -> DraftView:
    brief = spec.brief(reader_for(plan.grade or "")).model_dump()
    return DraftView(draft=draft, spec=spec, brief=brief)
