"""The introduction states what the class will be able to do, in the learners' words."""

from __future__ import annotations

import math
import re
from collections.abc import Sequence

from app.domains.content_engine.application.note_across_steps import INTRO_STEP
from app.domains.content_engine.application.slide_deck_coverage import words_of
from app.domains.content_engine.application.slide_deck_questions import slides_of
from app.domains.content_engine.domain.draft import Draft

_LEARNERS_WORDS = re.compile(r"\b(?:i|we|you) can\b|\bbe able to\b", re.IGNORECASE)
#: Words that every objective and every aim share, and so say nothing about the lesson.
_FILLER = frozenset(
    {"able", "that", "this", "from", "they", "will", "with", "using", "today", "students", "pupils"}
)
#: Words are compared by their first letters, so estimate, estimates and estimation match.
_STEM = 4
#: An aim is about the lesson when it keeps at least this share of the objective's words,
#: and never fewer than the minimum nor more than the cap.
_SHARE, _MIN_SHARED, _MAX_SHARED = 0.5, 2, 4
#: The aim comes right after the opening question: it is one of the first slides.
_EARLY = 3
_SHOWN = 80


def _stems(text: str) -> set[str]:
    return {word[:_STEM] for word in words_of(text) if len(word) >= _STEM and word not in _FILLER}


def _keeps_objective(text: str, objective: str) -> bool:
    wanted = _stems(objective)
    needed = min(_MAX_SHARED, max(_MIN_SHARED, math.ceil(_SHARE * len(wanted))))
    return len(_stems(text) & wanted) >= needed


def _states_aim(points: list[str], objectives: Sequence[str]) -> bool:
    text = " ".join(points)
    if not _LEARNERS_WORDS.search(text):
        return False
    return not objectives or any(_keeps_objective(text, objective) for objective in objectives)


def _fault(step: str, objectives: Sequence[str]) -> str:
    fault = (
        f"{step}: none of the first slides states the aim; give the second slide a point "
        "that says what the class will be able to do by the end, in the learners' words "
        '("By the end, I can ..."), using the objective\'s own words'
    )
    return f"{fault}, from the objective {objectives[0][:_SHOWN]!r}" if objectives else fault


def unstated_aim(draft: Draft, objectives: Sequence[str]) -> list[str]:
    """The introduction, when no slide states the objective as what the class can do."""
    return [
        _fault(unit.unit_id, objectives)
        for unit, part in draft.written()
        if unit.unit_id == INTRO_STEP
        and not any(_states_aim(points, objectives) for _, points in slides_of(part)[:_EARLY])
    ]
