"""The engine runs behind a piece of content: its submitted drafts and their logged model calls."""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.infrastructure.draft_runs import draft_runs, run_parts
from app.domains.content_engine.infrastructure.models import ContentDraftRecord
from app.domains.replay.models.generation_event import GenerationEvent

START = datetime(2026, 11, 1, 9, 0, tzinfo=timezone.utc)


def _draft(draft_id: str, saved_as: str | None, status: str, minutes: int) -> ContentDraftRecord:
    made = START + timedelta(minutes=minutes)
    return ContentDraftRecord(
        draft_id=draft_id,
        type="slide-deck",
        kind="slide_deck",
        spec_revision=1,
        unit="step",
        units=[],
        parts={},
        status=status,
        saved_as=saved_as,
        created_by="engine",
        created_at=made,
        updated_at=made + timedelta(minutes=4),
    )


def _call(correlation_id: str, milliseconds: float) -> GenerationEvent:
    return GenerationEvent(
        kind="engine_content",
        model="m",
        correlation_id=correlation_id,
        duration_ms=milliseconds,
    )


@pytest.mark.asyncio
async def test_runs_are_the_submitted_drafts_saved_as_the_content_oldest_first(
    db: AsyncSession,
) -> None:
    db.add_all(
        [
            _draft("DR-2", "AT-1", "submitted", 20),
            _draft("DR-1", "AT-1", "submitted", 0),
            _draft("DR-open", "AT-1", "open", 40),
            _draft("DR-other", "AT-2", "submitted", 5),
            _call("DR-1", 1500),
            _call("DR-1", 2500),
            _call("DR-other", 9000),
        ]
    )
    await db.flush()

    runs = await draft_runs(db, "AT-1")

    assert [(run.correlation_id, run.calls, run.seconds) for run in runs] == [
        ("DR-1", 2, 4.0),
        ("DR-2", 0, 0.0),
    ]
    assert runs[0].started_at == START
    assert runs[0].ended_at == START + timedelta(minutes=4)


@pytest.mark.asyncio
async def test_content_with_no_drafts_has_no_runs(db: AsyncSession) -> None:
    assert await draft_runs(db, "AT-none") == []


@pytest.mark.asyncio
async def test_run_parts_are_each_calls_parts_in_the_order_made(db: AsyncSession) -> None:
    first = GenerationEvent(
        kind="engine_content", model="m", correlation_id="DR-1", response={"parts": ["one"]}
    )
    second = GenerationEvent(
        kind="engine_content", model="m", correlation_id="DR-1", response={"parts": ["two"]}
    )
    db.add_all([first, second])
    await db.flush()

    assert await run_parts(db, ["DR-1", "DR-none"]) == {"DR-1": [["one"], ["two"]], "DR-none": []}
