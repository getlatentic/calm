"""The TikZ drawing of a construction, drawn from where its steps put everything.

An arc is drawn as a short stroke where it fixed a point, as a pupil's compass leaves it, and
each point is labelled on the side away from the middle of the figure.
"""

from __future__ import annotations

import math

from app.domains.artefacts.core.domain.construction.figure import Figure
from app.domains.artefacts.core.domain.construction.geometry import Line, Point

#: Half the sweep of an arc stroke either side of where it fixed a point, in degrees.
_STROKE = 14
#: How far a set-square line runs beyond the point it is drawn through.
_REACH = 3.0
#: How far a label stands off its point.
_LABEL_GAP = 0.45
#: How wide a drawing is drawn, in centimetres, whatever units its construction used.
_WIDTH = 6.5


def _fmt(value: float) -> str:
    return f"{value:.2f}".rstrip("0").rstrip(".") if value else "0"


def _xy(p: Point) -> str:
    return f"({_fmt(p.x)},{_fmt(p.y)})"


def _centre(figure: Figure) -> Point:
    points = list(figure.points.values())
    return Point(sum(p.x for p in points) / len(points), sum(p.y for p in points) / len(points))


def _within(line: Line, at: Point) -> bool:
    """Whether ``at`` lies on the drawn line strictly between its ends."""
    t = line.along(at)
    return t is not None and 0.02 < t < 0.98


def _heading(figure: Figure, at: Point, middle: Point) -> Point:
    """Where a label stands off its point: beside a line it lies on, else away from the middle.

    Beside a line it also steps a little along it, clear of the arc stroke that crosses there.
    """
    away = at.minus(middle)
    for name in figure.drawn:
        line = figure.lines[name]
        if _within(line, at):
            unit = line.direction.times(1 / line.direction.length())
            normal = Point(-unit.y, unit.x)
            if normal.x * away.x + normal.y * away.y < 0:
                normal = normal.times(-1)
            return normal.plus(unit.times(0.6))
    return away.times(1 / away.length()) if away.length() > 1e-6 else Point(0, 1)


def _label(figure: Figure, name: str, at: Point, middle: Point) -> str:
    place = at.plus(_heading(figure, at, middle).times(_LABEL_GAP))
    return f"  \\node at {_xy(place)} {{${name}$}};"


def _arc_strokes(figure: Figure) -> list[str]:
    strokes = []
    for name, circle in figure.arcs.items():
        marks = figure.arc_marks.get(name) or [circle.centre.plus(Point(0, circle.radius))]
        for mark in marks:
            towards = math.degrees(math.atan2(mark.y - circle.centre.y, mark.x - circle.centre.x))
            start = circle.centre.plus(
                Point(
                    math.cos(math.radians(towards - _STROKE)),
                    math.sin(math.radians(towards - _STROKE)),
                ).times(circle.radius)
            )
            strokes.append(
                f"  \\draw {_xy(start)} arc[start angle={_fmt(towards - _STROKE)}, "
                f"end angle={_fmt(towards + _STROKE)}, radius={_fmt(circle.radius)}];"
            )
    return strokes


def _segment(figure: Figure, name: str) -> str:
    line = figure.lines[name]
    if name in figure.points or len(name) == 2 and all(n in figure.points for n in name):
        return f"  \\draw {_xy(line.a)} -- {_xy(line.b)};"
    return _long_line(line)


def _long_line(line: Line) -> str:
    unit = line.direction.times(1 / line.direction.length())
    start, end = line.a.minus(unit.times(_REACH)), line.a.plus(unit.times(_REACH))
    return f"  \\draw {_xy(start)} -- {_xy(end)};"


def _scale(figure: Figure) -> float:
    """The scale that draws the figure about ``_WIDTH`` wide, whatever units it was built in."""
    xs = [p.x for p in figure.points.values()] + [c.centre.x for c in figure.arcs.values()]
    ys = [p.y for p in figure.points.values()] + [c.centre.y for c in figure.arcs.values()]
    span = max(max(xs) - min(xs), max(ys) - min(ys), 1.0) if xs else 1.0
    return round(_WIDTH / span, 2)


def tikz(figure: Figure) -> str:
    """The construction as one tikzpicture environment."""
    middle = _centre(figure) if figure.points else Point(0, 0)
    body = [
        *(_segment(figure, name) for name in figure.drawn),
        *(f"  \\draw {_xy(line.a)} -- {_xy(line.b)};" for line in figure.strokes),
        *_arc_strokes(figure),
        *(_label(figure, name, at, middle) for name, at in figure.points.items()),
    ]
    return (
        f"\\begin{{tikzpicture}}[scale={_fmt(_scale(figure))}, line width=0.5pt]\n"
        + "\n".join(body)
        + "\n\\end{tikzpicture}"
    )
