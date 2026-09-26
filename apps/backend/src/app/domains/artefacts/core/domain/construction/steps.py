"""A construction run step by step, the way a pupil makes it with ruler, compasses and set square.

The writer says what to do; this works out where everything falls. A step that cannot be done
as written, such as two arcs that do not meet where the step says, is refused with the reason,
so a construction that is stored is one that works.
"""

from __future__ import annotations

from collections.abc import Callable

from app.domains.artefacts.core.domain.construction.figure import (
    ConstructionError,
    Figure,
    number,
    pair,
    side,
)
from app.domains.artefacts.core.domain.construction.geometry import (
    Circle,
    Line,
    Point,
    Shape,
    distance,
    meeting_points,
    through_parallel,
    through_perpendicular,
)
from app.domains.artefacts.core.domain.construction.known import bisect, construct_angle


def _xy(raw: object) -> Point:
    if not isinstance(raw, list) or len(raw) != 2:
        raise ConstructionError("a point's place is [x, y]")
    return Point(number(raw[0], "x"), number(raw[1], "y"))


def _place_point(figure: Figure, step: dict[str, object]) -> None:
    name = str(step["point"])
    if "at" in step and "on" not in step and "meet" not in step:
        figure.add_point(name, _xy(step["at"]))
    elif "on" in step:
        start, end = (figure.point(n) for n in pair(step["on"]))
        fraction = number(step.get("at", 0.5), "at")
        figure.add_point(name, start.plus(end.minus(start).times(fraction)))
    elif "meet" in step:
        figure.add_point(name, _meeting(figure, step, name))
        figure.found.add(name)
    else:
        raise ConstructionError(
            f'say where point {name} is: "at": [x, y], "on": ["A", "B"] or "meet": ["a1", "a2"]'
        )


def _meeting(figure: Figure, step: dict[str, object], name: str) -> Point:
    refs = step["meet"]
    if not isinstance(refs, list) or len(refs) != 2:
        raise ConstructionError(f"{name} is where two arcs or lines meet")
    shapes = [figure.shape(ref) for ref in refs]
    found = _on_drawn_lines(meeting_points(*shapes), refs, shapes)
    known = [p for p in found if any(p.near(q) for q in figure.points.values())]
    fresh = [p for p in found if p not in known]
    if not found:
        raise ConstructionError(f"{refs[0]} and {refs[1]} do not meet{_apart(*shapes)}")
    if not fresh:
        where = next(n for n, q in figure.points.items() if q.near(known[0]))
        raise ConstructionError(
            f"{refs[0]} and {refs[1]} meet only at {where}, which is already there: "
            "open the compasses wider"
        )
    chosen = side(fresh, step.get("side"), name)
    for ref in refs:
        if isinstance(ref, str) and ref in figure.arcs:
            figure.arc_marks.setdefault(ref, []).append(chosen)
        elif isinstance(ref, list):
            figure.rule(*pair(ref))
    return chosen


def _apart(first: Shape, second: Shape) -> str:
    """Why two arcs miss each other, said as a pupil would put it right."""
    if not isinstance(first, Circle) or not isinstance(second, Circle):
        return ""
    gap = distance(first.centre, second.centre)
    if gap > first.radius + second.radius:
        return (
            f": their centres are {gap:.1f} apart and the radii add to "
            f"{first.radius + second.radius:.1f}, so open the compasses wider"
        )
    return ": one arc lies inside the other"


def _on_drawn_lines(found: list[Point], refs: list[object], shapes: list[Shape]) -> list[Point]:
    """The meetings on the part of a line a pupil draws between its two points, where any are.

    An arc crosses the line through B and C twice, but a pupil marks where it cuts BC itself.
    """
    segments = [
        shape
        for ref, shape in zip(refs, shapes, strict=True)
        if isinstance(ref, list) and isinstance(shape, Line)
    ]
    on = [p for p in found if all(line.drawn_through(p) for line in segments)]
    return on or found


def _draw_arc(figure: Figure, step: dict[str, object]) -> None:
    name = str(step["arc"])
    centre = figure.point(str(step.get("centre")))
    raw = step.get("radius")
    radius = (
        distance(*(figure.point(n) for n in pair(raw)))
        if isinstance(raw, list)
        else (number(raw, f"the radius of {name}"))
    )
    if radius <= 0:
        raise ConstructionError(f"the radius of {name} must be more than nothing")
    figure.add_arc(name, Circle(centre, radius))


def _rule(figure: Figure, step: dict[str, object]) -> None:
    a, b = pair(step["line"])
    figure.point(a), figure.point(b)
    figure.rule(a, b)


def _set_square(figure: Figure, step: dict[str, object], kind: str) -> None:
    name = str(step[kind])
    base = figure.shape(step.get("to"))
    if not isinstance(base, Line):
        raise ConstructionError(f"{name} is drawn against a line, not an arc")
    through = figure.point(str(step.get("through")))
    to = step.get("to")
    if isinstance(to, list):
        figure.rule(*pair(to))
    make = through_parallel if kind == "parallel" else through_perpendicular
    line = make(base, through)
    figure.lines[name] = line
    figure.drawn.append(name)
    figure.found.add(name)
    if kind == "perpendicular" and step.get("foot"):
        foot = meeting_points(line, base)[0]
        figure.add_point(str(step["foot"]), foot)
        figure.found.add(str(step["foot"]))


_ACTIONS: dict[str, Callable[[Figure, dict[str, object]], None]] = {
    "point": _place_point,
    "arc": _draw_arc,
    "line": _rule,
    "parallel": lambda figure, step: _set_square(figure, step, "parallel"),
    "perpendicular": lambda figure, step: _set_square(figure, step, "perpendicular"),
    "angle": construct_angle,
    "bisect": bisect,
}


def actions(step: dict[str, object]) -> list[str]:
    """What a step does. A step that also makes a point, such as a bisection, names it in point."""
    named = [key for key in _ACTIONS if key in step and key != "point"]
    return named or (["point"] if "point" in step else [])


def run(steps: list[dict[str, object]]) -> Figure:
    """The figure the steps make; the first step that cannot be done raises, saying which."""
    figure = Figure()
    for count, step in enumerate(steps, start=1):
        doing = actions(step)
        try:
            if len(doing) != 1:
                given = ", ".join(key for key in step if key != "say") or "nothing"
                raise ConstructionError(
                    f"a step does one of: {', '.join(_ACTIONS)}; this one gives {given}"
                )
            _ACTIONS[doing[0]](figure, step)
        except ConstructionError as error:
            raise ConstructionError(f"step {count}: {error}") from error
    return figure
