"""A step shows each idea once: a slide whose points another slide of the step already shows."""

from __future__ import annotations

import re

from slide_rules.config import MEASURE_UNITS
from slide_rules.deck import Deck
from slide_rules.latex_plain import plain_maths
from slide_rules.questions import slides_of

_SPACES = re.compile(r"\s+")
_MEASURE = re.compile(r"(?<![\w.,])(\d[\d,]*(?:\.\d+)?)\s*(" + "|".join(MEASURE_UNITS) + r")\b")


def _said(point: str) -> str:
    return _SPACES.sub(" ", plain_maths(point)).strip().rstrip(".").casefold()


def repeated_slides(draft: Deck) -> list[str]:
    """Each slide that says nothing its step does not say on another slide, told which one."""
    issues: list[str] = []
    for unit, part in draft.written():
        shown = [{_said(point) for point in points} - {""} for _, points in slides_of(part)]
        for number, points in enumerate(shown, start=1):
            same = next(
                (
                    other
                    for other, theirs in enumerate(shown, start=1)
                    if other != number and points <= theirs and (points < theirs or other < number)
                ),
                None,
            )
            if points and same is not None:
                issues.append(
                    f"{unit.unit_id}: slide {number} shows only what slide {same} shows; "
                    "show each idea once, on one slide"
                )
    return issues


def repeated_drawings(draft: Deck) -> list[str]:
    """Each drawing that an earlier slide of the deck already has, told which slide."""
    seen: dict[str, str] = {}
    issues: list[str] = []
    for unit, part in draft.written():
        for number, (slide, _) in enumerate(slides_of(part), start=1):
            figure = _SPACES.sub(" ", str(slide.get("figure") or "")).strip()
            where = f"{unit.unit_id} slide {number}"
            if figure and figure in seen:
                issues.append(
                    f"{where} has the same drawing as {seen[figure]}; draw it once, on the "
                    "slide it belongs to"
                )
            elif figure:
                seen[figure] = where
    return issues


def _measures(point: str) -> list[tuple[str, str]]:
    return _MEASURE.findall(plain_maths(point))


def repeated_measures(draft: Deck) -> list[str]:
    """Each slide that is not working and says one measure, such as ``2 km``, more than once."""
    issues: list[str] = []
    for unit, part in draft.written():
        for number, (_, points) in enumerate(slides_of(part), start=1):
            if any("=" in plain_maths(point) for point in points):
                continue
            seen = [measure for point in points for measure in _measures(point)]
            again = next((m for m in seen if seen.count(m) > 1), None)
            if again is not None:
                issues.append(
                    f"{unit.unit_id}: slide {number} says {again[0]} {again[1]} more than "
                    "once; say a measure once on a slide"
                )
    return issues
