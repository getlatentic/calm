"""A lesson note that asks the class to round or estimate has taught it first."""

from __future__ import annotations

import json
import re

from app.domains.content_engine.application.note_across_steps import EVALUATION_STEP, texts_of
from app.domains.content_engine.domain.draft import Draft
from app.shared.json_types import JsonObject

_ASKS = re.compile(r"\b(?:round(?:ed|ing)?|nearest|estimat\w*|approximat\w*)\b", re.IGNORECASE)
_SHOWS = re.compile(r"≈|\\approx|\b(?:round(?:ed|ing)?|nearest)\b", re.IGNORECASE)


def _questions(part: JsonObject) -> list[str]:
    return [
        *texts_of(part, "questions_for_the_class", "question"),
        *texts_of(part, "classwork", "question"),
    ]


def _workings(part: JsonObject) -> list[str]:
    """The working and the answer of each worked example, as text."""
    examples = part.get("worked_examples")
    return (
        [json.dumps(item, ensure_ascii=False) for item in examples]
        if isinstance(examples, list)
        else []
    )


def rounding_taught(draft: Draft) -> list[str]:
    """Faults of a finished note that asks for a rounded answer it never showed or practised."""
    if draft.missing():
        return []
    written = draft.written()
    asking = [
        (unit.unit_id, question)
        for unit, part in written
        for question in _questions(part)
        if _ASKS.search(question)
    ]
    if not asking:
        return []
    issues: list[str] = []
    if not any(_SHOWS.search(worked) for _, part in written for worked in _workings(part)):
        teaching = next(
            (unit.unit_id for unit, part in written if _workings(part)), written[0][0].unit_id
        )
        issues.append(
            f"{teaching}: {asking[0][1][:70]!r} asks the class to round or estimate, but no "
            "worked example shows it; give a worked example whose working rounds a result in "
            "a line of its own, and say to which place"
        )
    if all(step == EVALUATION_STEP for step, _ in asking):
        practice = [
            unit.unit_id
            for unit, part in written
            if unit.unit_id != EVALUATION_STEP and _questions(part)
        ]
        if practice:
            issues.append(
                f"{practice[-1]}: the evaluation asks the class to round or estimate, but no "
                "question before it practises that; give a question that asks for a rounded answer"
            )
    return issues
