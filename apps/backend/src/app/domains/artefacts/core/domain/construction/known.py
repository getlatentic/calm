"""Constructions a class already knows, done as one step, as a textbook writes them.

Once a class can construct a 60° angle or bisect an angle, a later construction says
"Construct an angle of 60° at B" and moves on. The app makes each one with its real arcs, so
the point it finds is constructed and the drawing shows every arc a pupil draws.
"""

from __future__ import annotations

import math

from app.domains.artefacts.core.domain.construction.figure import (
    ConstructionError,
    Figure,
    number,
    pair,
    side,
)
from app.domains.artefacts.core.domain.construction.geometry import Circle, Line, Point

#: The angles a class constructs directly; others come from bisecting and adding these.
ANGLES = (60, 90, 120)


def _unit(p: Point) -> Point:
    return p.times(1 / p.length())


def _turn(p: Point, degrees: float) -> Point:
    c, s = math.cos(math.radians(degrees)), math.sin(math.radians(degrees))
    return Point(p.x * c - p.y * s, p.x * s + p.y * c)


def _stepped_off(figure: Figure, name: str, vertex: Point, u: Point, r: float, turn: int) -> None:
    """Arcs of one radius stepped round from the arm, 60° at a time, as for 60° and 120°."""
    steps = abs(turn) // 60
    marks = [vertex.plus(_turn(u, math.copysign(60 * k, turn)).times(r)) for k in range(steps + 1)]
    figure.add_arc(f"{name}~0", Circle(vertex, r), *marks)
    for k in range(steps):
        figure.add_arc(f"{name}~{k + 1}", Circle(marks[k], r), marks[k + 1])


def _right_angle(figure: Figure, name: str, vertex: Point, u: Point, r: float, turn: int) -> None:
    """Arcs either side of the vertex on the arm produced, then wider arcs that meet over it."""
    near, far = vertex.plus(u.times(r)), vertex.minus(u.times(r))
    top = vertex.plus(_turn(u, turn).times(r * math.sqrt(1.25)))
    figure.add_arc(f"{name}~0", Circle(vertex, r), near, far)
    figure.add_arc(f"{name}~1", Circle(near, 1.5 * r), top)
    figure.add_arc(f"{name}~2", Circle(far, 1.5 * r), top)
    figure.strokes.append(Line(vertex, far))


def construct_angle(figure: Figure, step: dict[str, object]) -> None:
    """``{"angle": 60, "arm": ["B", "A"], "point": "C"}``: an angle at B on BA, new arm BC."""
    size = number(step["angle"], "an angle to construct")
    if size not in ANGLES:
        raise ConstructionError(
            f"a {size:g}° angle is not constructed in one step: construct one of "
            f"{', '.join(map(str, ANGLES))}, then bisect it or add to it"
        )
    at, towards = pair(step.get("arm"))
    name = str(step.get("point", ""))
    vertex, arm = figure.point(at), figure.point(towards).minus(figure.point(at))
    ends = {turn: vertex.plus(_turn(arm, turn)) for turn in (int(size), -int(size))}
    end = side(list(ends.values()), step.get("side"), name)
    turn = next(turn for turn, place in ends.items() if place.near(end))
    make = _right_angle if size == 90 else _stepped_off
    make(figure, name, vertex, _unit(arm), arm.length() / 2, turn)
    figure.add_point(name, end)
    figure.found.add(name)
    figure.rule(at, towards)
    figure.rule(at, name)


def _bisect_angle(figure: Figure, names: tuple[str, str, str], name: str) -> None:
    """Equal arcs from the vertex cut both arms; equal arcs from there meet on the bisector."""
    a, at, c = (figure.point(n) for n in names)
    arms = [a.minus(at), c.minus(at)]
    r = min(arm.length() for arm in arms) / 2
    d, e = (at.plus(_unit(arm).times(r)) for arm in arms)
    meet = d.plus(e).minus(at)
    if meet.near(at):
        raise ConstructionError(
            f"{''.join(names)} is a straight angle: construct a 90° angle to halve it"
        )
    figure.add_arc(f"{name}~0", Circle(at, r), d, e)
    figure.add_arc(f"{name}~1", Circle(d, r), meet)
    figure.add_arc(f"{name}~2", Circle(e, r), meet)
    reach = max(arm.length() for arm in arms)
    figure.add_point(name, at.plus(_unit(meet.minus(at)).times(reach)))
    figure.rule(names[1], names[0])
    figure.rule(names[1], names[2])
    figure.rule(names[1], name)


def _bisect_line(figure: Figure, names: tuple[str, str], name: str) -> None:
    """Equal arcs from both ends meet either side; the line through them halves the line."""
    a, b = (figure.point(n) for n in names)
    half = a.minus(b).length() / 2
    r = 1.4 * half
    middle = a.plus(b).times(0.5)
    across = _turn(_unit(b.minus(a)), 90).times(math.sqrt(r * r - half * half))
    top, bottom = middle.plus(across), middle.minus(across)
    figure.add_arc(f"{name}~0", Circle(a, r), top, bottom)
    figure.add_arc(f"{name}~1", Circle(b, r), top, bottom)
    figure.strokes.append(Line(top, bottom))
    figure.add_point(name, middle)
    figure.rule(*names)


def bisect(figure: Figure, step: dict[str, object]) -> None:
    """``{"bisect": ["A", "B", "C"], "point": "F"}`` halves angle ABC; two points halve a line."""
    names = step["bisect"]
    name = str(step.get("point", ""))
    if isinstance(names, list) and len(names) == 3:
        _bisect_angle(figure, (str(names[0]), str(names[1]), str(names[2])), name)
    elif isinstance(names, list) and len(names) == 2:
        _bisect_line(figure, (str(names[0]), str(names[1])), name)
    else:
        raise ConstructionError("bisect an angle by its three points, or a line by its two")
    figure.found.add(name)
