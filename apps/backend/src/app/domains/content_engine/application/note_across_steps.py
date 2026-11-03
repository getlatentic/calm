"""What the steps of a lesson note say to each other, checked once the steps are written."""

from __future__ import annotations

import re

from app.domains.content_engine.domain.draft import Draft
from app.shared.json_types import JsonObject, JsonValue
from app.shared.note_text import question_stem

#: The step that keeps the plan's own questions, so another step changes its question instead.
EVALUATION_STEP = "evaluation"
#: The step that opens the lesson: the recall question, the aim, the idea the lesson builds on.
INTRO_STEP = "intro"
_ASKED = (
    ("questions_for_the_class", "question"),
    ("classwork", "question"),
    ("worked_examples", "problem"),
)


_NUMBER = re.compile(r"\d[\d,]*(?:\.\d+)?")


def numbers_key(asked: str) -> str | None:
    """The numbers of a problem when it has two or more: a rewording keeps them."""
    numbers = sorted({found.replace(",", "").rstrip(".") for found in _NUMBER.findall(asked)})
    return " ".join(numbers) if len(numbers) >= 2 else None


def _same_problem(asked: str) -> str:
    """A question's numbers when it has two or more, else its words."""
    return numbers_key(asked) or question_stem(asked)


def texts_of(part: JsonObject, field: str, name: str) -> list[str]:
    """The ``name`` text of each item of the part's ``field`` list."""
    items: JsonValue | None = part.get(field)
    return [
        str(item[name]).strip()
        for item in (items if isinstance(items, list) else [])
        if isinstance(item, dict) and isinstance(item.get(name), str)
    ]


def _asked(part: JsonObject) -> list[str]:
    """Every question the step puts to the class, and the problem of each worked example."""
    return [text for field, name in _ASKED for text in texts_of(part, field, name)]


def repeated_questions(draft: Draft) -> list[str]:
    """A question asked in more than one step, told to the step that is not the evaluation's."""
    homes: dict[str, list[str]] = {}
    shown: dict[str, str] = {}
    for unit, part in draft.written():
        for asked in _asked(part):
            stem = _same_problem(asked)
            steps = homes.setdefault(stem, [])
            if unit.unit_id not in steps:
                steps.append(unit.unit_id)
            shown.setdefault(stem, asked)
    issues: list[str] = []
    for stem, steps in homes.items():
        if len(steps) < 2:
            continue
        change = (
            next(step for step in steps if step != EVALUATION_STEP)
            if EVALUATION_STEP in steps
            else steps[-1]
        )
        others = ", ".join(step for step in steps if step != change)
        issues.append(
            f"{change}: {shown[stem][:70]!r} is also asked in {others}; "
            "give each step its own question"
        )
    return issues
