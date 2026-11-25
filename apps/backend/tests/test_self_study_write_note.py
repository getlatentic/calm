"""Writing a guest's note: saved section by section, finished once, and never left hanging."""

from __future__ import annotations

from datetime import UTC, datetime

import pytest
from calm.json_types import JsonObject
from calm.revision_note.errors import StudentPackGenerationError
from calm.revision_note.learner_state_input import LearnerInputs

from app.domains.self_study.application.answers import mark_quick_check
from app.domains.self_study.application.types import ClassTestItem, SessionRecord
from app.domains.self_study.application.write_note import (
    GENERATION_FAILED,
    StepWritten,
    WriteNote,
    learner_from_check,
)


def _results() -> JsonObject:
    items = [
        ClassTestItem(f"{objective}-{n}", objective, 1, "q", {"A": "1", "B": "2"}, "A", {})
        for objective in ("lop01", "lop02")
        for n in range(2)
    ]
    answers = {item.item_id: "A" if item.objective_id == "lop01" else "B" for item in items}
    return mark_quick_check(items, answers).results


def _session(status: str = "writing") -> SessionRecord:
    return SessionRecord(
        session_id="S1",
        guest_id="G1",
        plan_version_id="LPV-1",
        title="Equivalent fractions",
        status=status,
        check_kind="choice",
        item_ids=[],
        results=_results(),
        bands=None,
        questions_correct=2,
        questions_total=4,
        sections_total=None,
        steps=[],
        manifest=None,
        sections_read=0,
        failure=None,
        created_at=datetime(2026, 11, 24, tzinfo=UTC),
    )


class _Store:
    def __init__(self, session: SessionRecord) -> None:
        self.session = session
        self.steps: list[tuple[str, int, int]] = []
        self.finished: JsonObject | None = None
        self.failed: str | None = None

    async def job_session(self, session_id: str) -> SessionRecord | None:
        return self.session if session_id == self.session.session_id else None

    async def record_step(self, session_id: str, step: JsonObject, index: int, total: int) -> None:
        self.steps.append((str(step["step_id"]), index, total))

    async def finish(self, session_id: str, manifest: JsonObject) -> None:
        self.finished = manifest

    async def fail(self, session_id: str, reason: str) -> None:
        self.failed = reason


class _Writer:
    def __init__(self, error: Exception | None = None) -> None:
        self.error = error
        self.learner: LearnerInputs | None = None

    async def write(
        self,
        *,
        plan_version_id: str,
        learner: LearnerInputs,
        focal_learner_id: str,
        on_step: StepWritten,
    ) -> JsonObject:
        self.learner = learner
        for index in range(2):
            await on_step({"step_id": f"s{index}"}, index, 2)
        if self.error is not None:
            raise self.error
        return {"steps": [{"step_id": "s0"}, {"step_id": "s1"}]}


@pytest.mark.asyncio
async def test_each_section_is_saved_as_written_then_the_note_is_finished() -> None:
    store, writer = _Store(_session()), _Writer()
    await WriteNote(store, writer)("S1")
    assert store.steps == [("s0", 0, 2), ("s1", 1, 2)]
    assert store.finished == {"steps": [{"step_id": "s0"}, {"step_id": "s1"}]}
    assert writer.learner is not None
    assert writer.learner.bands == {"lop01": "extend", "lop02": "remediate"}
    assert writer.learner.marked_questions == {"lop01": 2, "lop02": 2}


@pytest.mark.asyncio
async def test_a_session_not_waiting_for_its_note_is_left_alone() -> None:
    store, writer = _Store(_session(status="ready")), _Writer()
    await WriteNote(store, writer)("S1")
    assert writer.learner is None and store.finished is None


@pytest.mark.asyncio
async def test_a_refusal_is_recorded_with_its_reason() -> None:
    store = _Store(_session())
    await WriteNote(store, _Writer(StudentPackGenerationError("class_pack_not_approved")))("S1")
    assert store.failed == "class_pack_not_approved" and store.finished is None


@pytest.mark.asyncio
async def test_any_other_failure_shows_as_failed_instead_of_retrying() -> None:
    store = _Store(_session())
    await WriteNote(store, _Writer(RuntimeError("model down")))("S1")
    assert store.failed == GENERATION_FAILED


def test_the_check_is_read_with_the_class_test_reader() -> None:
    learner = learner_from_check(_session())
    assert set(learner.states) == {"lop01", "lop02"}
