"""Slides and decks built by hand, for the tests of the checks that read them."""

from __future__ import annotations

from app.domains.artefacts.core.domain.parts import Unit
from app.domains.content_engine.domain.draft import Draft
from app.domains.content_engine.domain.lesson import LessonUnit
from app.shared.json_types import JsonObject, JsonValue

NOTES = "Ask the class, wait for answers, and note anyone who forgets to round."


def slide(*points: str, title: str = "A slide") -> JsonObject:
    return {
        "title": title,
        "points": [{"point": point} for point in points],
        "speaker_notes": NOTES,
    }


def deck(**steps: list[JsonObject]) -> Draft:
    return Draft(
        draft_id="D1",
        type="slide-deck",
        kind="slide_deck",
        spec_revision=1,
        plan_version_id="LPV-1",
        session_id=None,
        unit=Unit.PLAN_STEP,
        units=tuple(LessonUnit(step, step.title(), Unit.PLAN_STEP) for step in steps),
        parts={step: {"slides": list[JsonValue](slides)} for step, slides in steps.items()},
    )
