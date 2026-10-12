"""Save a finished lesson-note draft as the lesson note: one markdown section for each step."""

from __future__ import annotations

import json

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.part_markdown import part_as_markdown
from app.domains.artefacts.core.domain.parts import PartSchema
from app.domains.artefacts.core.domain.specification import (
    ContentSpecification,
    specification_ref,
)
from app.domains.artefacts.lesson_note.application.store import LessonNotes
from app.domains.artefacts.lesson_note.domain.note import LessonNote, NoteSection
from app.domains.content_engine.domain.draft import Draft, DraftError
from app.shared.json_types import JsonObject, JsonValue
from app.shared.llm_markup import reader_ready
from app.shared.note_text import corrects_itself, without_record_ids

#: The least text a step's note holds. The shortest steps of the pipeline's own notes run to 400.
MIN_NOTE_CHARS = 300


def _text_chars(value: JsonValue) -> int:
    """The characters of text in a part, however deeply its lists and groups nest."""
    if isinstance(value, str):
        return len(value.strip())
    if isinstance(value, list):
        return sum(_text_chars(item) for item in value)
    if isinstance(value, dict):
        return sum(_text_chars(item) for item in value.values())
    return 0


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

    def __init__(self, notes: LessonNotes) -> None:
        self._notes = notes

    async def issues(self, db: AsyncSession, draft: Draft) -> list[str]:
        """A step's note says enough to teach from: it is not a few headings."""
        return [
            f"{unit.unit_id}: the note holds {words} characters of text; add substance, such as "
            "more teaching points, a worked example or questions, until a teacher can teach "
            "from it"
            for unit, part in draft.written()
            if (words := _text_chars(part)) < MIN_NOTE_CHARS
        ] + [
            f"{unit.unit_id}: the note leaves a second thought in its text ('Wait', 'Actually, "
            "we made a mistake'): work it out first and write only the corrected version"
            for unit, part in draft.written()
            if corrects_itself(json.dumps(part, ensure_ascii=False))
        ]

    def preview(self, draft: Draft) -> JsonObject:
        return {"content_type": draft.type, "sections": draft.sections()}

    async def save(
        self, db: AsyncSession, draft: Draft, spec: ContentSpecification, generator: JsonObject
    ) -> str:
        if draft.plan_version_id is None or spec.parts is None:
            raise DraftError("a lesson note is made from a plan version")
        if draft.saved_as is not None:
            raise DraftError("a lesson note is revised in its chat, not drafted again")
        note = LessonNote(
            plan_version_id=draft.plan_version_id, sections=_sections(draft, spec.parts)
        )
        stored = await self._notes.add(
            db,
            note,
            {
                **specification_ref(spec),
                "origin": "generated",
                "generator": generator,
                "engine": {"draft_id": draft.draft_id},
            },
        )
        await db.commit()
        return stored.artefact_id
