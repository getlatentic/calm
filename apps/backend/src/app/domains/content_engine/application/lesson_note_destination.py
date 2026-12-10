"""Save a finished lesson-note draft as the lesson note: one markdown section for each step."""

from __future__ import annotations

from calm.drafts.draft import Draft, DraftError
from calm.engine.drafting.held_checks import held_checks_record
from calm.json_types import JsonObject
from calm.lesson_note.domain.note import LessonNote, NoteSection
from calm.specification.part_markdown import part_as_markdown
from calm.specification.parts import PartSchema
from calm.specification.specification import (
    ContentSpecification,
    specification_ref,
)
from calm.text.llm_markup import reader_ready
from calm.text.note_text import without_record_ids
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.lesson_note.application.store import LessonNotes

HELD_CHECKS = (
    "note_substance",
    "no_second_thoughts",
    "size_rule_correct",
    "rounding_correct",
    "distinct_questions",
    "rounding_taught",
)


def _sections(draft: Draft, schema: PartSchema) -> list[NoteSection]:
    sections = [
        NoteSection(
            step_id=unit.unit_id,
            body=without_record_ids(reader_ready(part_as_markdown(part, schema.fields))),
        )
        for unit, part in draft.written()
    ]
    if any(not section.body.strip() for section in sections):
        raise DraftError("a step's note says nothing: write at least one field of it")
    return sections


class LessonNoteDestination:
    """The note is stored as every lesson note is, so what reads notes reads this one."""

    def __init__(self, notes: LessonNotes, db: AsyncSession) -> None:
        self._notes = notes
        self._db = db

    async def preview(self, draft: Draft) -> JsonObject:
        return {"content_type": draft.type, "sections": draft.sections()}

    async def save(self, draft: Draft, spec: ContentSpecification, generator: JsonObject) -> str:
        if draft.plan_version_id is None or spec.parts is None:
            raise DraftError("a lesson note is made from a plan version")
        note = LessonNote(
            plan_version_id=draft.plan_version_id, sections=_sections(draft, spec.parts)
        )
        if draft.saved_as is not None:
            await self._notes.revise(
                self._db,
                draft.saved_as,
                note.model_dump(mode="json"),
                summary=None,
                based_on=draft.based_on,
                chat_id=draft.made_in,
                parts=dict(draft.parts),
            )
            await self._db.commit()
            return draft.saved_as
        stored = await self._notes.add(
            self._db,
            note,
            {
                **specification_ref(spec),
                "origin": "generated",
                "generator": generator,
                "engine": {"draft_id": draft.draft_id},
                "review": held_checks_record(HELD_CHECKS),
            },
            chat_id=draft.made_in,
            parts=dict(draft.parts),
        )
        await self._db.commit()
        return stored.artefact_id
