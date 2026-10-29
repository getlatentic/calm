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


def _slides(part: JsonObject) -> list[JsonObject]:
    slides: JsonValue | None = part.get("slides")
    return (
        [slide for slide in slides if isinstance(slide, dict)] if isinstance(slides, list) else []
    )


def _states_result(point: str) -> bool:
    return bool(_RESULT.search(point)) and any(c.isdigit() for c in point) and "?" not in point


def evaluation_slide_issues(draft: Draft) -> list[str]:
    """Faults of the evaluation's slides, and of slides that rehearse its problems."""
    written = draft.written()
    issues: list[str] = []
    problems: set[str] = set()
    for unit, part in written:
        if unit.unit_id != EVALUATION_STEP:
            continue
        for number, slide in enumerate(_slides(part), start=1):
            for point in _points(slide):
                if _states_result(point):
                    issues.append(
                        f"{unit.unit_id}: slide {number}: {point[:60]!r} gives the answer; put "
                        "it in the speaker notes and show only the question"
                    )
                if key := numbers_key(plain_maths(point)):
                    problems.add(key)
    for unit, part in written:
        if unit.unit_id == EVALUATION_STEP:
            continue
        for number, slide in enumerate(_slides(part), start=1):
            issues += [
                f"{unit.unit_id}: slide {number}: {point[:60]!r} is a problem of the "
                f"{EVALUATION_STEP}; practise with other numbers"
                for point in _points(slide)
                if numbers_key(plain_maths(point)) in problems
            ]
    return issues
