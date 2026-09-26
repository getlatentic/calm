"""The results a construction claims, checked against the figure its steps made.

A result is checked where it rests on something the construction found, since a claim about
points placed by hand only checks where they were put.
"""

from __future__ import annotations

from collections.abc import Callable
from itertools import combinations

from app.domains.artefacts.core.domain.construction.figure import (
    ConstructionError,
    Figure,
    number,
)
from app.domains.artefacts.core.domain.construction.geometry import Line, angle, distance

#: Angles a class constructs are multiples of this, in degrees.
_SET_SIZE = 15


def _angle_claim(figure: Figure, claim: dict[str, object]) -> str | None:
    names = claim["angle"]
    if not isinstance(names, list) or len(names) != 3:
        return "an angle is named by three points, the vertex in the middle"
    p, at, q = (figure.point(str(n)) for n in names)
    made, said = angle(at, p, q), number(claim.get("is"), "an angle's size")
    if abs(made - said) > 0.5:
        return f"angle {''.join(map(str, names))} is {made:.1f}°, not {said:g}°"
    return None


def _measure(figure: Figure, names: object) -> tuple[str, float]:
    """A length named by two points or an angle by three, with what the numbers mean."""
    if isinstance(names, list) and len(names) == 3:
        p, at, q = (figure.point(str(n)) for n in names)
        return "angle", angle(at, p, q)
    if isinstance(names, list) and len(names) == 2:
        return "length", distance(*(figure.point(str(n)) for n in names))
    raise ConstructionError("compare two lengths, each two points, or two angles, each three")


def _equal_claim(figure: Figure, claim: dict[str, object]) -> str | None:
    raw = claim["equal"]
    if not isinstance(raw, list) or len(raw) != 2:
        raise ConstructionError("compare two lengths, each two points, or two angles, each three")
    (kind, first), (other, second) = (_measure(figure, names) for names in raw)
    if kind != other:
        raise ConstructionError("compare a length with a length, or an angle with an angle")
    if abs(first - second) > 1e-3 * max(first, second, 1.0):
        return f"the {kind}s are {first:.2f} and {second:.2f}, not equal"
    return None


def _parallel_claim(figure: Figure, claim: dict[str, object]) -> str | None:
    raw = claim["parallel"]
    if not isinstance(raw, list) or len(raw) != 2:
        raise ConstructionError("compare two lines, each named by its two points")
    first, second = (figure.shape(line) for line in raw)
    if not isinstance(first, Line) or not isinstance(second, Line):
        return "only lines are parallel"
    d1, d2 = first.direction, second.direction
    if abs(d1.x * d2.y - d1.y * d2.x) > 1e-3 * d1.length() * d2.length():
        return "the lines are not parallel"
    return None


_CLAIMS: dict[str, Callable[[Figure, dict[str, object]], str | None]] = {
    "angle": _angle_claim,
    "equal": _equal_claim,
    "parallel": _parallel_claim,
}


def _named(raw: object) -> list[str]:
    """Every point or line a claim names."""
    if isinstance(raw, str):
        return [raw]
    if isinstance(raw, list):
        return [name for item in raw for name in _named(item)]
    return []


def _by_hand(figure: Figure, kind: str, claim: dict[str, object]) -> str | None:
    """A claim about points placed by hand only checks where they were put, not the construction."""
    names = _named(claim[kind])
    if any(name in figure.found for name in names):
        return None
    return (
        f"the result {kind} {', '.join(dict.fromkeys(names))} rests only on points placed by "
        "hand: construct the point it is about with arcs or a set square, and name it"
    )


def _set_by_hand(figure: Figure) -> list[str]:
    """Each drawn angle of a set size made by placing points by hand, not by construction.

    A pupil cannot set a 60 or 90 degree angle with ruler and compasses except by constructing
    it, so a figure that places one is passing off the result it should construct.
    """
    placed = {name for name in figure.points if name not in figure.found}
    arms: dict[str, set[str]] = {}
    for a, b in figure.ruled:
        if a in placed and b in placed:
            arms.setdefault(a, set()).add(b)
            arms.setdefault(b, set()).add(a)
    wrong = []
    for vertex, ends in arms.items():
        for p, q in combinations(sorted(ends), 2):
            size = angle(figure.points[vertex], figure.points[p], figure.points[q])
            if 1 < size < 179 and abs(size - _SET_SIZE * round(size / _SET_SIZE)) < 0.5:
                wrong.append(
                    f"angle {p}{vertex}{q} is exactly {round(size)}° only because of where its "
                    "points were placed by hand: construct it with arcs, or if it is any angle, "
                    "place the points elsewhere"
                )
    return wrong


def untrue(figure: Figure, claims: list[dict[str, object]]) -> list[str]:
    """Each claimed result the figure does not bear out, said with what it shows instead."""
    wrong = []
    for claim in claims:
        kind = next((name for name in _CLAIMS if name in claim), None)
        if kind is None:
            given = ", ".join(claim) or "nothing"
            wrong.append(f"a result is one of: {', '.join(_CLAIMS)}; this one gives {given}")
            continue
        try:
            problem = _CLAIMS[kind](figure, claim) or _by_hand(figure, kind, claim)
        except ConstructionError as error:
            problem = str(error)
        if problem:
            wrong.append(problem)
    return wrong


def check(figure: Figure, claims: list[dict[str, object]]) -> list[str]:
    """What is wrong with the figure: angles set by hand, then results it does not bear out."""
    return [*_set_by_hand(figure), *untrue(figure, claims)]
