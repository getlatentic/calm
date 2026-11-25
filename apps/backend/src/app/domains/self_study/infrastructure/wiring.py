"""Composition for the note job: the student-pack service opens a language model when built."""

from __future__ import annotations

from app.db.session import AsyncSessionLocal
from app.domains.artefacts.types.post_class_review_pack.infrastructure.wiring import (
    build_student_pack_service,
)
from app.domains.self_study.application.write_note import WriteNote
from app.domains.self_study.infrastructure.job_store import SqlAlchemyNoteJobStore
from app.domains.self_study.infrastructure.note_writer import PersonalisedNoteWriter


def build_write_note() -> WriteNote:
    return WriteNote(
        SqlAlchemyNoteJobStore(AsyncSessionLocal),
        PersonalisedNoteWriter(build_student_pack_service(), AsyncSessionLocal),
    )
