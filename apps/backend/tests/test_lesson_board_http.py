"""The lesson board over HTTP: the plan as columns, each material made from it as a row."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

import pytest
from calm.json_types import JsonObject
from calm.plugins.content_types import Audience
from calm.specification.types import ArtefactReviewStatus, ArtefactScope
from httpx import AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.models import Artefact, ContentVersion
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.wiring import LESSON_DESK
from app.domains.content_engine.infrastructure.lesson_board_reads import read_lesson_board
from app.domains.content_engine.infrastructure.models import ContentDraftRecord
from app.shared.auth import Actor
from tests.content_engine_support import PLAN, SPEC
from tests.lesson_chat_support import LESSON, seed_period
from tests.test_content_engine_http import http  # noqa: F401

pytestmark = pytest.mark.asyncio

#: The chat whose turn is writing the open lesson note.
WRITING_CHAT = "CHAT-WRITING"

UNITS = [
    {"unit": "plan_step", "unit_id": "s1", "label": "Same"},
    {"unit": "plan_step", "unit_id": "s2", "label": "Mixed"},
]
SLIDES: JsonObject = {
    "slides": [
        {"title": "Same denominators", "points": [], "speaker_notes": ""},
        {"title": "Add the tops", "points": [], "speaker_notes": ""},
    ]
}


def _draft(
    draft_id: str, type_slug: str, kind: str, parts: JsonObject, **row: object
) -> ContentDraftRecord:
    return ContentDraftRecord(
        draft_id=draft_id,
        type=type_slug,
        kind=kind,
        spec_revision=1,
        plan_version_id=PLAN,
        unit="plan_step",
        units=UNITS,
        parts=parts,
        created_by="T",
        **row,
    )


async def _seed_materials(db: AsyncSession) -> None:
    await build_content_catalogue().register(
        db,
        slug="slide-deck",
        label="Slides",
        audience=Audience.LEARNER,
        made_from_a_plan_version=True,
        spec_fields=SPEC,
        created_by="Researcher",
    )
    db.add_all(
        [
            Artefact(
                artefact_id="AT-SLIDES",
                artefact_type="slide_deck",
                scope=ArtefactScope.CLASS_LEVEL.value,
                plan_version_id=PLAN,
                manifest={},
                version=1,
                review_status=ArtefactReviewStatus.APPROVED,
            ),
            ContentVersion(artefact_id="AT-SLIDES", number=2, manifest={}),
            _draft(
                "CDR-SLIDES",
                "slide-deck",
                "slide_deck",
                {"s1": SLIDES, "s2": SLIDES},
                status="submitted",
                saved_as="AT-SLIDES",
                created_at=datetime(2026, 12, 1, tzinfo=UTC),
            ),
            _draft(
                "CDR-NOTE",
                "lesson-note",
                "lesson_note",
                {"s1": {"on_the_board": "Keep the bottom; add the tops.", "teaching_points": []}},
                status="open",
                made_in=WRITING_CHAT,
            ),
            _draft("CDR-LEARNER", "lesson-note", "lesson_note", {}, status="open", student_id="S1"),
        ]
    )
    await db.flush()


def _turn_running(monkeypatch: pytest.MonkeyPatch, running: bool) -> None:
    def standing(content_id: str, chat_id: str | None = None) -> JsonObject:
        return {"working": running and chat_id == WRITING_CHAT, "waiting": 0, "error": None}

    monkeypatch.setattr(LESSON_DESK, "standing", standing)


async def test_the_board_shows_the_plan_and_each_material_by_step(
    http: tuple[AsyncClient, list[Actor]],  # noqa: F811
    db: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, caller = http
    await seed_period(db)
    await _seed_materials(db)
    _turn_running(monkeypatch, running=True)

    board = await client.get(f"/lessons/{LESSON}/board")
    no_plan = await client.get(f"/lessons/{uuid.uuid4()}/board")
    not_a_lesson = await client.get("/lessons/not-a-lesson/board")
    caller[0] = Actor(role="teacher", auth_id="code|x", teacher_id=uuid.uuid4(), full_name="T")
    not_hers = await client.get(f"/lessons/{LESSON}/board")

    assert board.status_code == 200, board.text
    body = board.json()
    assert body["plan"] == {
        "version_id": PLAN,
        "status": "approved",
        "title": "Adding fractions",
        "objective": "Add fractions with a common denominator",
        "minutes": None,
        "steps": [
            {
                "step_id": "s1",
                "kind": "core",
                "title": "Same",
                "summary": None,
                "minutes": None,
                "detail": None,
            },
            {
                "step_id": "s2",
                "kind": "core",
                "title": "Mixed",
                "summary": None,
                "minutes": None,
                "detail": None,
            },
        ],
    }
    assert body["changed_steps"] == []
    note, slides = body["rows"]
    assert note == {
        "type": "lesson-note",
        "label": "Lesson note",
        "content_id": None,
        "version": None,
        "writing": True,
        "made_from": PLAN,
        "count": "1 step",
        "cells": {
            "s1": {
                "state": "done",
                "title": None,
                "lines": ["Keep the bottom; add the tops."],
                "count": None,
            },
            "s2": {"state": "writing", "title": None, "lines": [], "count": None},
        },
    }
    assert (slides["content_id"], slides["version"], slides["writing"]) == ("AT-SLIDES", 2, False)
    assert (slides["label"], slides["count"]) == ("Slides", "4 slides")
    assert slides["cells"]["s2"] == {
        "state": "done",
        "title": "Same denominators",
        "lines": ["Add the tops"],
        "count": 2,
    }
    assert no_plan.json() == {"plan": None, "changed_steps": [], "rows": [], "drafting": None}
    assert not_a_lesson.status_code == 404
    assert not_hers.status_code == 403


async def _statements(db: AsyncSession) -> int:
    """How many statements reading the board sends."""
    connection = (await db.connection()).sync_connection
    assert connection is not None
    sent: list[str] = []

    def count(*args: object) -> None:
        sent.append("statement")

    event.listen(connection, "before_cursor_execute", count)
    try:
        await read_lesson_board(db, LESSON, is_working=lambda _chat: False)
    finally:
        event.remove(connection, "before_cursor_execute", count)
    return len(sent)


async def test_a_draft_whose_chat_stopped_is_not_shown_as_being_written(
    http: tuple[AsyncClient, list[Actor]],  # noqa: F811
    db: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, _ = http
    await seed_period(db)
    await _seed_materials(db)
    _turn_running(monkeypatch, running=False)

    note = (await client.get(f"/lessons/{LESSON}/board")).json()["rows"][0]

    assert note["writing"] is False
    assert list(note["cells"]) == ["s1"]


async def test_the_board_costs_the_same_queries_however_many_materials_it_has(
    http: tuple[AsyncClient, list[Actor]],  # noqa: F811
    db: AsyncSession,
) -> None:
    await seed_period(db)
    await _seed_materials(db)
    few = await _statements(db)
    db.add_all(
        [
            _draft(f"CDR-MORE-{n}", "worked-examples", "worked_examples", {}, status="open")
            for n in range(5)
        ]
    )
    await db.flush()

    assert few == 4
    assert await _statements(db) == few


def _plan_draft(lesson: str, made_in: str) -> ContentDraftRecord:
    return ContentDraftRecord(
        draft_id="CDR-PLAN",
        type="lesson-plan",
        kind="lesson_plan",
        spec_revision=1,
        session_id=lesson,
        unit="lesson",
        units=[
            {"unit": "lesson", "unit_id": "lesson", "label": "Fractions"},
            {"unit": "curriculum_objective", "unit_id": "po1", "label": "Add"},
        ],
        parts={"lesson": {"intro": {"title": "Recall", "estimated_minutes": 5}}},
        status="open",
        made_in=made_in,
        created_by="engine",
    )


async def test_a_lesson_with_no_plan_shows_it_as_far_as_the_agent_has_written(
    http: tuple[AsyncClient, list[Actor]],  # noqa: F811
    db: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, _ = http
    lesson = uuid.uuid4().hex
    db.add(_plan_draft(lesson, WRITING_CHAT))
    await db.flush()

    _turn_running(monkeypatch, running=True)
    writing = (await client.get(f"/lessons/{lesson}/board")).json()
    _turn_running(monkeypatch, running=False)
    stopped = (await client.get(f"/lessons/{lesson}/board")).json()

    assert writing["plan"] is None
    assert writing["drafting"] == {
        "objectives": [],
        "steps": [{"title": "Recall", "minutes": 5}],
        "written": 1,
        "total": 2,
    }
    assert stopped["drafting"] is None
