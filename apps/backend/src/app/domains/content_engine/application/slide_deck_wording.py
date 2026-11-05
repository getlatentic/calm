"""How a slide's points are worded: words stay words, and a question is put as what it is."""

from __future__ import annotations

import re

from app.shared.json_types import JsonObject, JsonValue
from app.shared.latex_plain import plain_maths

_MATHS = re.compile(r"\$([^$]*)\$")
_TEXT = re.compile(r"\\text\{[^{}]*\}")
_COMMAND = re.compile(r"\\[A-Za-z]+")
_WORD = re.compile(r"[A-Za-z]{3,}")
_CONTINUES = re.compile(r"^(?:and|or|but|so|then|using|with|to|of|in|for|by|because|which|that)\b")
_RELATION = re.compile(r"\s*[=≈≠≤≥<>]\s*")
_GIVEN_OR_FIND = re.compile(r"^\s*(?:given|find)\s*:", re.IGNORECASE)
_EXAMPLE = re.compile(r"\b(?:for example|for instance|e\.g\.|such as)", re.IGNORECASE)
_QUANTITY = re.compile(r"(\d[\d,]*(?:\.\d+)?)\s*([a-z]+)")
_LEFT_WORD = re.compile(r"[a-z]+")
#: Words that name no particular thing, so a side made only of them names nothing.
_GENERIC = frozenset(
    "a an the this that for example e g eg distance length value answer result number "
    "amount estimate approximation".split()
)


def _points(slide: JsonObject) -> list[str]:
    entries: JsonValue | None = slide.get("points")
    return [
        str(entry["point"]).strip()
        for entry in (entries if isinstance(entries, list) else [])
        if isinstance(entry, dict) and isinstance(entry.get("point"), str)
    ]


def _has_words_in_maths(point: str) -> bool:
    """A formula that holds a word, such as ``$Estimation = 5$``, rather than only symbols."""
    return any(
        _WORD.search(_COMMAND.sub("", _TEXT.sub("", inside))) for inside in _MATHS.findall(point)
    )


def _names_nothing(left: str) -> bool:
    """A side with no figure whose words are all generic, as in ``the distance``."""
    words = _LEFT_WORD.findall(left)
    return not any(c.isdigit() for c in left) and all(word in _GENERIC for word in words)


def _says_nothing(point: str) -> bool:
    """A point whose result repeats the side before it (``2 km ≈ 2 km``) or has none to follow."""
    sides = [side.strip(" .").casefold() for side in _RELATION.split(plain_maths(point))]
    return any(
        right
        and any(character.isdigit() for character in right)
        and (left.endswith(right) or _names_nothing(left))
        for left, right in zip(sides, sides[1:], strict=False)
    )


def _quantities(point: str) -> set[tuple[str, str]]:
    """The measures a point names, as number and unit, such as ``2 km``."""
    return {
        (number.replace(",", ""), unit)
        for number, unit in _QUANTITY.findall(plain_maths(point).casefold())
    }


def _example_repeated(points: list[str], index: int) -> bool:
    """Whether an example point gives a measure that another point of the slide gives too."""
    if not _EXAMPLE.search(points[index]):
        return False
    others = set().union(*(_quantities(p) for i, p in enumerate(points) if i != index))
    return bool(_quantities(points[index]) & others)


def wording_faults(where: str, slide: JsonObject) -> list[str]:
    """Faults in how a slide's points are worded; each names its slide."""
    points = _points(slide)
    faults = [
        f"{where}: {point[:50]!r} has words inside $ signs; write words as plain text, and "
        "put a unit or a word inside a formula in \\text{}"
        for point in points
        if _has_words_in_maths(point)
    ]
    faults += [
        f"{where}: {point[:50]!r} carries on the sentence of the point before it; write the "
        "sentence as one point"
        for point in points[1:]
        if _CONTINUES.match(point)
    ]
    faults += [
        f"{where}: {point[:50]!r} says nothing, because both sides of it are the same; give "
        "the point something to teach or leave it out"
        for point in points
        if _says_nothing(point)
    ]
    faults += [
        f"{where}: {point[:50]!r} gives an example whose measure another point of the slide "
        "gives too; show the measure once"
        for index, point in enumerate(points)
        if _example_repeated(points, index)
    ][:1]
    if any(_GIVEN_OR_FIND.match(point) for point in points) and not any(
        character.isdigit() for point in points for character in point
    ):
        faults.append(
            f"{where}: 'Given' and 'Find' labels are for a problem with numbers; for this "
            "question write one point: the question as the teacher would ask it aloud"
        )
    return faults
