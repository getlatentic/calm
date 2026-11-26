"""Writing a lesson's class note for a waiting guest: finished once, and never left hanging."""

from __future__ import annotations

from datetime import UTC, datetime

import pytest
from calm.json_types import JsonObject
from calm.revision_note.errors import StudentPackGenerationError

from app.domains.self_study.application.types import SessionRecord
from app.domains.self_study.application.write_note import GENERATION_FAILED, WriteNote

NOTE: JsonObject = {"steps": [{"step_id": "s0"}, {"step_id": "s1"}]}


def _session(status: str = "writing") -> SessionRecord:
    return SessionRecord(
        session_id="S1",
        guest_id="G1",
        plan_version_id="LPV-1",
        title="Equivalent fractions",
        status=status,
        sections_total=None,
        manifest=None,
        sections_read=0,
        failure=None,
        created_at=datetime(2026, 11, 26, tzinfo=UTC),
    )


class _Store:
    def __init__(self, session: SessionRecord) -> None:
        self.session = session
        self.finished: JsonObject | None = None
        self.failed: str | None = None

    async def job_session(self, session_id: str) -> SessionRecord | None:
        return self.session if session_id == self.session.session_id else None

    async def finish(self, session_id: str, manifest: JsonObject) -> None:
        self.finished = manifest

    async def fail(self, session_id: str, reason: str) -> None:
        self.failed = reason


class _Writer:
    def __init__(self, error: Exception | None = None) -> None:
        self.error = error
        self.lessons: list[str] = []

    async def class_note(self, plan_version_id: str) -> JsonObject:
        self.lessons.append(plan_version_id)
        if self.error is not None:
            raise self.error
        return NOTE


@pytest.mark.asyncio
async def test_the_lessons_class_note_is_written_then_the_session_is_finished() -> None:
    store, writer = _Store(_session()), _Writer()
    await WriteNote(store, writer)("S1")
    assert writer.lessons == ["LPV-1"]
    assert store.finished == NOTE


@pytest.mark.asyncio
async def test_a_session_not_waiting_for_its_note_is_left_alone() -> None:
    store, writer = _Store(_session(status="ready")), _Writer()
    await WriteNote(store, writer)("S1")
    assert writer.lessons == [] and store.finished is None


@pytest.mark.asyncio
async def test_a_refusal_is_recorded_with_its_reason() -> None:
    store = _Store(_session())
    await WriteNote(store, _Writer(StudentPackGenerationError("plan_version_not_found")))("S1")
    assert store.failed == "plan_version_not_found" and store.finished is None


@pytest.mark.asyncio
async def test_any_other_failure_shows_as_failed_instead_of_retrying() -> None:
    store = _Store(_session())
    await WriteNote(store, _Writer(RuntimeError("model down")))("S1")
    assert store.failed == GENERATION_FAILED
