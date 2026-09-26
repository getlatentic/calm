"""What a construction has made so far, and the reading of the names and numbers a step gives."""

from __future__ import annotations

from dataclasses import dataclass, field

from app.domains.artefacts.core.domain.construction.geometry import Circle, Line, Point, Shape

#: How far a point may sit from the origin, in the drawing's units.
REACH = 20.0
_SIDES = {
    "above": lambda p: p.y,
    "below": lambda p: -p.y,
    "right": lambda p: p.x,
    "left": lambda p: -p.x,
}


class ConstructionError(ValueError):
    """A step that cannot be done as written; the message says why."""


@dataclass
class Figure:
    """Everything a construction has made so far, by name, in the order it was made."""

    points: dict[str, Point] = field(default_factory=dict)
    lines: dict[str, Line] = field(default_factory=dict)
    arcs: dict[str, Circle] = field(default_factory=dict)
    #: Where each arc was used to fix a point: the arc is drawn there.
    arc_marks: dict[str, list[Point]] = field(default_factory=dict)
    #: The segments a ruler draws, as pairs of point names or a named line.
    drawn: list[str] = field(default_factory=list)
    #: The segments ruled between two named points.
    ruled: list[tuple[str, str]] = field(default_factory=list)
    #: Ruled lines with no name of their own, such as a line produced beyond a point.
    strokes: list[Line] = field(default_factory=list)
    #: The points and lines the construction finds, rather than ones placed by hand.
    found: set[str] = field(default_factory=set)

    def point(self, name: str) -> Point:
        if name not in self.points:
            raise ConstructionError(f"there is no point {name} yet")
        return self.points[name]

    def add_point(self, name: str, at: Point) -> None:
        if not name or name in self.points:
            raise ConstructionError(f"a new point needs a name of its own, not {name!r}")
        if abs(at.x) > REACH or abs(at.y) > REACH:
            raise ConstructionError(f"point {name} falls off the page")
        self.points[name] = at

    def add_arc(self, name: str, arc: Circle, *marks: Point) -> None:
        if not name or name in self.arcs:
            raise ConstructionError(f"a new arc needs a name of its own, not {name!r}")
        self.arcs[name] = arc
        self.arc_marks.setdefault(name, []).extend(marks)

    def rule(self, a: str, b: str) -> None:
        """A line the construction works against is ruled, as it is on a pupil's page."""
        if f"{a}{b}" not in self.drawn and f"{b}{a}" not in self.drawn:
            self.drawn.append(f"{a}{b}")
            self.ruled.append((a, b))
            self.lines.setdefault(f"{a}{b}", Line(self.point(a), self.point(b)))

    def shape(self, ref: object) -> Shape:
        """An arc or named line by name, or the line through two named points."""
        if isinstance(ref, str) and ref in self.arcs:
            return self.arcs[ref]
        if isinstance(ref, str) and ref in self.lines:
            return self.lines[ref]
        if isinstance(ref, list) and len(ref) == 2:
            return Line(self.point(str(ref[0])), self.point(str(ref[1])))
        raise ConstructionError(f"{ref!r} is not an arc, a line or two points")


def number(raw: object, what: str) -> float:
    if isinstance(raw, bool) or not isinstance(raw, (int, float)):
        raise ConstructionError(f"{what} is a number")
    return float(raw)


def pair(raw: object) -> tuple[str, str]:
    if not isinstance(raw, list) or len(raw) != 2:
        raise ConstructionError('a line is named by its two points, such as ["A", "B"]')
    return str(raw[0]), str(raw[1])


def side(points: list[Point], chosen: object, name: str) -> Point:
    """The one of two places a point can fall that ``chosen`` (above, below, left, right) picks."""
    if len(points) == 1:
        return points[0]
    separating = [
        key for key, rank in _SIDES.items() if abs(rank(points[0]) - rank(points[1])) > 1e-4
    ]
    if chosen not in _SIDES:
        raise ConstructionError(
            f"{name} can fall in two places: say which side, {' or '.join(separating)}"
        )
    if str(chosen) not in separating:
        raise ConstructionError(
            f"{name}: both meeting points are equally {chosen}; say {' or '.join(separating)}"
        )
    return max(points, key=_SIDES[str(chosen)])
