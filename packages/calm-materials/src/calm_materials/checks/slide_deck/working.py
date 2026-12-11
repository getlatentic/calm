"""A worked example's slide shows every line of the note's working, in the note's numbers."""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterator, Mapping
from math import ceil

from calm.text.latex_plain import plain_maths

from calm_materials.checks.slide_deck.config import EVALUATION_STEP, LIMITS
from calm_materials.checks.slide_deck.coverage import words_of
from calm_materials.checks.slide_deck.deck import Deck
from calm_materials.checks.slide_deck.note_examples import worked_examples
from calm_materials.checks.slide_deck.problem_numbers import holds, number_count
from calm_materials.checks.slide_deck.questions import slides_of

_SHOWN = 70
_REASON = " — "
#: A point carries the note's reason when it keeps this share of the reason's words.
_REASON_KEPT = 0.7
_MIN_REASON_WORDS = 2
#: A slide that is not a worked example holds this many points at most.
_TEACHING_POINTS = LIMITS["teaching_points"]
_LINES_PER_POINT = LIMITS["max_lines_per_point"]
#: A worked slide's first point is the problem; the rest hold its working.
_MAX_POINTS = LIMITS["max_points"]


def _line_of(line: str) -> str:
    """A line of the note's working as written, without the reason that follows its dash."""
    return line.split(_REASON, 1)[0]


def _working_of(line: str) -> str:
    return plain_maths(_line_of(line))


def worked_lines(note: str) -> list[tuple[str, list[str]]]:
    """The problem of each worked example in a step's note with the lines of its working."""
    return [(example.problem, example.lines) for example in worked_examples(note)]


def _reason_of(line: str) -> str:
    return line.split(_REASON, 1)[1] if _REASON in line else ""


def worked_slides(
    draft: Deck, note: Mapping[str, str]
) -> Iterator[tuple[str, str, int, list[str], list[str]]]:
    """Each worked example that has a slide: step, problem, slide number, its points, its lines."""
    for unit, part in draft.written():
        if unit.unit_id == EVALUATION_STEP:
            continue
        slides = slides_of(part)
        for problem, lines in worked_lines(note.get(unit.unit_id, "")):
            if not number_count(problem):
                continue
            for number, (_, points) in enumerate(slides, start=1):
                if points and holds(points[0], problem):
                    yield unit.unit_id, problem, number, points, lines
                    break


def missing_working(draft: Deck, note: Mapping[str, str]) -> list[str]:
    """Each line of a note's worked example, with numbers, that its slide leaves out."""
    return [
        f"{step}: slide {number} works the example {problem[:_SHOWN]!r} but "
        f"leaves out the note's line {_working_of(line)!r}; show every line of the "
        "note's working, in order"
        for step, problem, number, points, lines in worked_slides(draft, note)
        for line in lines
        if number_count(_line_of(line))
        and not any(holds(point, _line_of(line)) for point in points[1:])
    ]


def _gives_reason(point: str, line: str) -> bool:
    reason = words_of(_reason_of(line))
    if _REASON in point:
        return True
    return len(reason) >= _MIN_REASON_WORDS and (
        len(reason & words_of(point)) >= _REASON_KEPT * len(reason)
    )


def reasons_on_slides(draft: Deck, note: Mapping[str, str]) -> list[str]:
    """Each working point that carries the note's reason for the line, which is for the notes."""
    return [
        f"{step}: slide {number} writes the reason after the line {_working_of(line)!r}; a "
        "working point is the line alone, in the note's numbers, and its reason goes in the "
        "speaker notes"
        for step, _, number, points, lines in worked_slides(draft, note)
        for line in lines
        if number_count(_line_of(line))
        and _reason_of(line)
        and any(holds(point, _line_of(line)) and _gives_reason(point, line) for point in points[1:])
    ]


def crowded_slides(draft: Deck, note: Mapping[str, str]) -> list[str]:
    """Each slide that is not a worked example and has more points than a class can hold."""
    worked = {(step, number) for step, _, number, _, _ in worked_slides(draft, note)}
    return [
        f"{unit.unit_id}: slide {number} has {len(points)} points; a slide that teaches a rule "
        f"or an idea holds at most {_TEACHING_POINTS}: put the rest on the next slide, so each "
        "is shown large"
        for unit, part in draft.written()
        if unit.unit_id != EVALUATION_STEP
        for number, (_, points) in enumerate(slides_of(part), start=1)
        if len(points) > _TEACHING_POINTS and (unit.unit_id, number) not in worked
    ]


#: Signs a slide may write for the note's, so ``10/2`` writes ``10 ÷ 2``.
_SAME_SIGN = str.maketrans({"÷": "/", "×": "*", "·": "*", "−": "-", "–": "-", "—": "-"})


def _written_form(text: str) -> str:
    return "".join(plain_maths(text).split()).translate(_SAME_SIGN)


def _points_of(lines: list[str], points: list[str]) -> list[int]:
    """The working point that writes each line, read in order through the points.

    A line is written where its text stands, so lines that share their numbers, as
    ``2x = 13 - 3`` and ``2x = 10`` do, are still told apart. Each line is looked for from
    the point that wrote the line before it; a line no point writes in the note's form
    is not counted.
    """
    forms = [_written_form(point) for point in points]
    placed: list[int] = []
    point = 0
    for line in map(_written_form, lines):
        found = next((i for i in range(point, len(forms)) if line in forms[i]), None)
        if found is not None:
            placed.append(found)
            point = found
    return placed


def _lines_allowed(line_count: int) -> int:
    """Two lines to a point, or as many as the slide's working points need to hold them all."""
    return max(_LINES_PER_POINT, ceil(line_count / (_MAX_POINTS - 1)))


def packed_points(draft: Deck, note: Mapping[str, str]) -> list[str]:
    """Each working point that writes more lines of the note's working than a class can follow."""
    faults: list[str] = []
    for step, _, number, points, lines in worked_slides(draft, note):
        working = points[1:]
        numbered = [_line_of(line) for line in lines if number_count(_line_of(line))]
        allowed = _lines_allowed(len(numbered))
        faults += [
            f"{step}: slide {number}: the point {working[index][:_SHOWN]!r} writes {count} lines "
            f"of the note's working; put at most {allowed} lines on a point, in order"
            for index, count in sorted(Counter(_points_of(numbered, working)).items())
            if count > allowed
        ]
    return faults
