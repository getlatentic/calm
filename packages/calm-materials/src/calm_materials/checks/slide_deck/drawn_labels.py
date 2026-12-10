"""A drawing's labels read from the back of the room: few of them, and each with room of its own.

A table of numbers drawn as a grid is the usual fault: its numbers are wider than its cells, so
they run into each other. The numbers belong in the slide's points instead.
"""

from __future__ import annotations

import re
from itertools import pairwise

from calm_materials.checks.slide_deck.config import LIMITS
from calm_materials.checks.slide_deck.deck import Deck
from calm_materials.checks.slide_deck.label_room import (
    font_scale,
    printed_characters,
    room_between,
)
from calm_materials.checks.slide_deck.number_lines import marks_of
from calm_materials.checks.slide_deck.questions import slides_of

MAX_LABELS = LIMITS["max_drawing_labels"]

_NUMBER = r"-?\d+(?:\.\d+)?"
#: ``\node[options] at (x,y) {text}``, its text holding at most one level of braces.
_LABELLED_NODE = re.compile(
    rf"\\node\s*(?:\[([^\]]*)\])?\s*at\s*\(\s*({_NUMBER})\s*,\s*({_NUMBER})\s*\)\s*"
    r"\{((?:[^{}]|\{[^{}]*\})*)\}"
)
_SIDES = ("above", "below", "left", "right")


def _labels(figure: str) -> list[tuple[str, float, float, str]]:
    """Each printed label: the side it is set on, where, and its text."""
    found = []
    for options, x, y, text in _LABELLED_NODE.findall(figure):
        if printed_characters(text):
            side = next((name for name in _SIDES if name in options), "")
            found.append((side, float(x), float(y), text))
    return found


def _run_together(figure: str) -> list[str]:
    """The faults of labels on one row that would print over each other; at most one."""
    rows: dict[tuple[str, float], list[tuple[float, str]]] = {}
    for side, x, y, text in _labels(figure):
        rows.setdefault((side, round(y, 2)), []).append((x, text))
    for row in rows.values():
        for (x1, left), (x2, right) in pairwise(sorted(row)):
            scale = max(font_scale(left), font_scale(right))
            need = room_between(printed_characters(left), printed_characters(right), scale)
            if x2 - x1 < need:
                return [
                    f"the labels {left.strip()} and {right.strip()} stand {x2 - x1:g} apart and "
                    f"need {need:.1f}, so they print over each other; give each label room, or "
                    "write a table of numbers as points rather than drawing it"
                ]
    return []


def _too_many(figure: str) -> list[str]:
    count = len(_labels(figure))
    if count <= MAX_LABELS:
        return []
    return [
        f"the drawing has {count} labels, more than a class can read from the back; keep at "
        f"most {MAX_LABELS}, or write the numbers as points"
    ]


def unreadable_labels(draft: Deck) -> list[str]:
    """Each drawing, other than a number line, whose labels are too many or run together."""
    return [
        f"{unit.unit_id}: slide {number}: {fault}"
        for unit, part in draft.written()
        for number, (slide, _) in enumerate(slides_of(part), start=1)
        if (figure := str(slide.get("figure") or "")) and not marks_of(figure)
        for fault in (*_too_many(figure), *_run_together(figure))
    ]
