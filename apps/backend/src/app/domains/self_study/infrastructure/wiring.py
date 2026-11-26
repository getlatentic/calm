"""Composition for the note job: the class-note service opens a language model when built."""

from __future__ import annotations

from app.db.session import AsyncSessionLocal
from app.domains.artefacts.types.post_class_review_pack.infrastructure.wiring import (
    build_student_pack_service,
)
from app.domains.self_study.application.write_note import WriteNote
from app.domains.self_study.infrastructure.class_note_writer import ServiceClassNoteWriter
from app.domains.self_study.infrastructure.job_store import SqlAlchemyNoteJobStore


def build_write_note() -> WriteNote:
    return WriteNote(
        SqlAlchemyNoteJobStore(AsyncSessionLocal),
        ServiceClassNoteWriter(build_student_pack_service(), AsyncSessionLocal),
    )
