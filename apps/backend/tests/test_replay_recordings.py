"""A recording is found for the learner it was written for, or for the class when there is none."""

from __future__ import annotations

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.infrastructure import replay_recordings
from app.domains.content.infrastructure.replay_recordings import RunRecordings
from app.domains.content_engine.infrastructure.models import ContentDraftRecord
from app.domains.content_engine.infrastructure.tap import AgentChatEvent

pytestmark = pytest.mark.asyncio


def _draft(draft_id: str, student_id: str | None) -> ContentDraftRecord:
    return ContentDraftRecord(
        draft_id=draft_id,
        type="revision-note",
        kind="lesson",
        spec_revision=1,
        plan_version_id="LPV-1",
        unit="lesson_objective",
        units=[{"unit_id": "lop01", "unit": "lesson_objective", "label": "One"}],
        parts={"lop01": {"title": draft_id}},
        status="submitted",
        saved_as=f"AT-{draft_id}",
        student_id=student_id,
        created_by="t",
        author="agent",
    )


async def _heard(*_args: object) -> list[AgentChatEvent]:
    return [AgentChatEvent("agent_text", {"text": "Writing."})]


async def test_each_request_finds_only_its_own_run(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(replay_recordings, "_events_of", _heard)
    db.add_all([_draft("class", None), _draft("one", "S-1")])
    await db.commit()
    recordings = RunRecordings(lambda: db)

    class_run = await recordings.find("revision-note", ["lop01"], None)
    learner_run = await recordings.find("revision-note", ["lop01"], "S-1")
    other_learner = await recordings.find("revision-note", ["lop01"], "S-2")

    assert class_run is not None and class_run.parts["lop01"]["title"] == "class"
    assert learner_run is not None and learner_run.parts["lop01"]["title"] == "one"
    assert other_learner is None
