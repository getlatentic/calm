"""The slides that put the evaluation's questions to the class: no answer shown, no rehearsal."""

from __future__ import annotations

import re

from app.domains.content_engine.application.note_across_steps import EVALUATION_STEP, numbers_key
from app.domains.content_engine.domain.draft import Draft
from app.shared.json_types import JsonObject, JsonValue
from app.shared.latex_plain import plain_maths

_RESULT = re.compile(r"≈|\\approx|\b(?:answer|approx\w*)\b", re.IGNORECASE)


def _points(slide: JsonObject) -> list[str]:
    entries: JsonValue | None = slide.get("points")
    return [
        str(entry["point"]).strip()
        for entry in (entries if isinstance(entries, list) else [])
        if isinstance(entry, dict) and isinstance(entry.get("point"), str)
    ]


def slides_of(part: JsonObject) -> list[tuple[JsonObject, list[str]]]:
    """Each slide of a part with its points, in order."""
    return [(slide, _points(slide)) for slide in _slides(part)]


def _slides(part: JsonObject) -> list[JsonObject]:
    slides: JsonValue | None = part.get("slides")
    return (
        [slide for slide in slides if isinstance(slide, dict)] if isinstance(slides, list) else []
    )


def _states_result(point: str) -> bool:
    return bool(_RESULT.search(point)) and any(c.isdigit() for c in point) and "?" not in point


def _problem_of(slide: JsonObject) -> str | None:
    """The numbers a slide's points share: what identifies the problem it puts."""
    return numbers_key(plain_maths(" ".join(_points(slide))))


def _answers_given(part: JsonObject) -> list[str]:
    return [
        f"{EVALUATION_STEP}: slide {number}: {point[:60]!r} gives the answer; put it in the "
        "speaker notes and show only the question"
        for number, slide in enumerate(_slides(part), start=1)
        for point in _points(slide)
        if _states_result(point)
    ]


def _rehearsals(draft: Draft, problems: set[str]) -> list[str]:
    return [
        f"{unit.unit_id}: slide {number} puts a problem the {EVALUATION_STEP} asks, so the class "
        "would meet it twice; delete the slide, or use another question of the note for this step"
        for unit, part in draft.written()
        if unit.unit_id != EVALUATION_STEP
        for number, slide in enumerate(_slides(part), start=1)
        if _problem_of(slide) in problems
    ]


def evaluation_slide_issues(draft: Draft) -> list[str]:
    """Faults of the evaluation's slides, and of slides that rehearse its problems."""
    evaluation = [part for unit, part in draft.written() if unit.unit_id == EVALUATION_STEP]
    problems = {
        key for part in evaluation for slide in _slides(part) if (key := _problem_of(slide))
    }
    answers = [fault for part in evaluation for fault in _answers_given(part)]
    return [*answers, *_rehearsals(draft, problems)]
