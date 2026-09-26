"""Plane geometry for ruler, compasses and set square: points, lines, circles, meetings."""

from __future__ import annotations

import math
from dataclasses import dataclass

EPS = 1e-6


@dataclass(frozen=True)
class Point:
    x: float
    y: float

    def minus(self, other: Point) -> Point:
        return Point(self.x - other.x, self.y - other.y)

    def plus(self, other: Point) -> Point:
        return Point(self.x + other.x, self.y + other.y)

    def times(self, k: float) -> Point:
        return Point(self.x * k, self.y * k)

    def length(self) -> float:
        return math.hypot(self.x, self.y)

    def near(self, other: Point) -> bool:
        return self.minus(other).length() < 1e-4


@dataclass(frozen=True)
class Line:
    """The straight line through ``a`` in the direction ``d``; drawn from ``a`` to ``b``."""

    a: Point
    b: Point

    @property
    def direction(self) -> Point:
        return self.b.minus(self.a)

    def along(self, p: Point) -> float | None:
        """How far along from ``a`` (0) to ``b`` (1) ``p`` lies, or None when it is off the line."""
        d, w = self.direction, p.minus(self.a)
        if abs(d.x * w.y - d.y * w.x) / d.length() > 1e-4:
            return None
        return (d.x * w.x + d.y * w.y) / (d.x**2 + d.y**2)

    def drawn_through(self, p: Point) -> bool:
        """Whether ``p`` lies on the line as drawn, between its ends."""
        t = self.along(p)
        return t is not None and -1e-6 <= t <= 1 + 1e-6


@dataclass(frozen=True)
class Circle:
    centre: Point
    radius: float


Shape = Line | Circle


def distance(p: Point, q: Point) -> float:
    return p.minus(q).length()


def angle(at: Point, p: Point, q: Point) -> float:
    """The angle p-at-q, in degrees from 0 to 180."""
    u, v = p.minus(at), q.minus(at)
    cosine = (u.x * v.x + u.y * v.y) / (u.length() * v.length())
    return math.degrees(math.acos(max(-1.0, min(1.0, cosine))))


def _circle_circle(c1: Circle, c2: Circle) -> list[Point]:
    gap = distance(c1.centre, c2.centre)
    if gap < EPS or gap > c1.radius + c2.radius + EPS or gap < abs(c1.radius - c2.radius) - EPS:
        return []
    along = (c1.radius**2 - c2.radius**2 + gap**2) / (2 * gap)
    height = math.sqrt(max(0.0, c1.radius**2 - along**2))
    unit = c2.centre.minus(c1.centre).times(1 / gap)
    base = c1.centre.plus(unit.times(along))
    if height < 1e-4:
        return [base]
    normal = Point(-unit.y, unit.x)
    return [base.plus(normal.times(height)), base.minus(normal.times(height))]


def _line_circle(line: Line, circle: Circle) -> list[Point]:
    d = line.direction
    f = line.a.minus(circle.centre)
    a = d.x**2 + d.y**2
    b = 2 * (f.x * d.x + f.y * d.y)
    c = f.x**2 + f.y**2 - circle.radius**2
    disc = b * b - 4 * a * c
    if disc < -EPS:
        return []
    root = math.sqrt(max(0.0, disc))
    ts = [(-b + root) / (2 * a), (-b - root) / (2 * a)] if root > 1e-4 else [-b / (2 * a)]
    return [line.a.plus(d.times(t)) for t in ts]


def _line_line(l1: Line, l2: Line) -> list[Point]:
    d1, d2 = l1.direction, l2.direction
    cross = d1.x * d2.y - d1.y * d2.x
    if abs(cross) < EPS:
        return []
    w = l2.a.minus(l1.a)
    t = (w.x * d2.y - w.y * d2.x) / cross
    return [l1.a.plus(d1.times(t))]


def meeting_points(s1: Shape, s2: Shape) -> list[Point]:
    """Where two shapes meet, lines taken as extending beyond their drawn ends."""
    if isinstance(s1, Circle) and isinstance(s2, Circle):
        return _circle_circle(s1, s2)
    if isinstance(s1, Line) and isinstance(s2, Line):
        return _line_line(s1, s2)
    line, circle = (s1, s2) if isinstance(s1, Line) else (s2, s1)
    assert isinstance(line, Line) and isinstance(circle, Circle)
    return _line_circle(line, circle)


def through_parallel(line: Line, point: Point) -> Line:
    return Line(point, point.plus(line.direction))


def through_perpendicular(line: Line, point: Point) -> Line:
    d = line.direction
    return Line(point, point.plus(Point(-d.y, d.x)))
