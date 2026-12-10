"""A lesson-note draft saves as a new note, or as a new version of the note it revises."""

from __future__ import annotations

from dataclasses import replace
from types import SimpleNamespace
from typing import Any

import pytest
from calm.drafts.draft import Draft
from calm.drafts.lesson import LessonUnit
from calm.specification.parts import PartSchema, Unit

from app.domains.content_engine.application.lesson_note_destination import LessonNoteDestination

SCHEMA = PartSchema.from_record([{"name": "body", "description": "The note", "type": "text"}])


class _Notes:
    def __init__(self) -> None:
        self.added: list[dict[str, Any]] = []
        self.revised: list[dict[str, Any]] = []

    async def add(self, db: object, note: Any, refs: dict[str, Any], **made: Any) -> Any:
        self.added.append({"note": note, **made})
        return SimpleNamespace(artefact_id="AT-NEW")

    async def revise(self, db: object, artefact_id: str, manifest: Any, **where: Any) -> int:
        self.revised.append({"artefact_id": artefact_id, "manifest": manifest, **where})
        return 2


class _Db:
    commits = 0

    async def commit(self) -> None:
        self.commits += 1


def _draft(saved_as: str | None) -> Draft:
    return Draft(
        draft_id="CDR-1",
        type="lesson-note",
        kind="lesson_note",
        spec_revision=1,
        plan_version_id="LPV-1",
        session_id="S",
        unit=Unit.PLAN_STEP,
        units=(LessonUnit("intro", "Intro", Unit.PLAN_STEP),),
        parts={"intro": {"body": "Order 2/3, 3/4 and 5/8."}},
        saved_as=saved_as,
        based_on=1 if saved_as else None,
        made_in="RVT-1" if saved_as else None,
    )


@pytest.mark.asyncio
async def test_a_draft_of_an_existing_note_saves_as_its_next_version() -> None:
    notes, db = _Notes(), _Db()
    spec = SimpleNamespace(parts=SCHEMA)

    saved = await LessonNoteDestination(notes, db).save(_draft("AT-NOTE"), spec, {})  # type: ignore[arg-type]

    assert saved == "AT-NOTE"
    assert notes.added == []
    (version,) = notes.revised
    assert (version["artefact_id"], version["based_on"], version["chat_id"]) == (
        "AT-NOTE",
        1,
        "RVT-1",
    )
    assert version["manifest"]["sections"][0]["step_id"] == "intro"
    assert version["parts"] == {"intro": {"body": "Order 2/3, 3/4 and 5/8."}}
    assert db.commits == 1


@pytest.mark.asyncio
async def test_a_new_note_keeps_the_chat_and_the_parts_it_was_written_in() -> None:
    notes, db = _Notes(), _Db()
    draft = replace(_draft(None), made_in="RVT-2")

    saved = await LessonNoteDestination(notes, db).save(
        draft, SimpleNamespace(parts=SCHEMA, kind="lesson_note", revision=1), {}
    )  # type: ignore[arg-type]

    assert saved == "AT-NEW"
    (added,) = notes.added
    assert (added["chat_id"], added["parts"]) == ("RVT-2", draft.parts)
