"""A step shows each idea once: a slide whose points another slide of the step already shows."""

from __future__ import annotations

import re

from app.domains.content_engine.application.slide_deck_questions import slides_of
from app.domains.content_engine.domain.draft import Draft
from app.shared.latex_plain import plain_maths

_SPACES = re.compile(r"\s+")


def _said(point: str) -> str:
    return _SPACES.sub(" ", plain_maths(point)).strip().rstrip(".").casefold()


def repeated_slides(draft: Draft) -> list[str]:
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


def repeated_drawings(draft: Draft) -> list[str]:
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
