"""A worked example's slide shows every line of the note's working, in the note's numbers."""

from __future__ import annotations

import re
from collections.abc import Mapping

from app.domains.artefacts.core.domain.part_markdown import title_of
from app.domains.content_engine.application.note_across_steps import EVALUATION_STEP
from app.domains.content_engine.application.problem_numbers import holds, number_count
from app.domains.content_engine.application.slide_deck_coverage import worked_section
from app.domains.content_engine.application.slide_deck_questions import slides_of
from app.domains.content_engine.domain.draft import Draft
from app.shared.latex_plain import plain_maths

_EXAMPLE = re.compile(
    rf"\*\*{title_of('problem')}\.\*\*\s*(.+?)\s*\*\*{title_of('solution')}\.\*\*\s*(.+?)"
    rf"(?=\*\*{title_of('answer')}\.\*\*|\*\*\d+\.\*\*|\Z)",
    re.DOTALL,
)
_LINE = re.compile(r"^\s*[-*]\s+(.+?)\s*$", re.MULTILINE)
_SHOWN = 70
_REASON = " — "


def _working_of(line: str) -> str:
    """A line of the note's working without the reason that follows its dash."""
    return plain_maths(line.split(_REASON, 1)[0])


def worked_lines(note: str) -> list[tuple[str, list[str]]]:
    """The problem of each worked example in a step's note with the lines of its working."""
    return [
        (problem, _LINE.findall(solution))
        for problem, solution in _EXAMPLE.findall(worked_section(note))
    ]


def missing_working(draft: Draft, note: Mapping[str, str]) -> list[str]:
    """Each line of a note's worked example, with numbers, that its slide leaves out."""
    faults: list[str] = []
    for unit, part in draft.written():
        if unit.unit_id == EVALUATION_STEP:
            continue
        slides = slides_of(part)
        for problem, lines in worked_lines(note.get(unit.unit_id, "")):
            shown = next(
                (
                    (n, points)
                    for n, (_, points) in enumerate(slides, start=1)
                    if points and holds(points[0], problem)
                ),
                None,
            )
            if shown is None:
                continue
            number, points = shown
            faults += [
                f"{unit.unit_id}: slide {number} works the example {problem[:_SHOWN]!r} but "
                f"leaves out the note's line {_working_of(line)!r}; show every line of the "
                "note's working, in order"
                for line in lines
                if number_count(line) and not any(holds(point, line) for point in points[1:])
            ]
    return faults
