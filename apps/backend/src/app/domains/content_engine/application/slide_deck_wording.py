"""How a slide's points are worded: words stay words, and a question is put as what it is."""

from __future__ import annotations

import re

from app.shared.json_types import JsonObject, JsonValue

_MATHS = re.compile(r"\$([^$]*)\$")
_TEXT = re.compile(r"\\text\{[^{}]*\}")
_COMMAND = re.compile(r"\\[A-Za-z]+")
_WORD = re.compile(r"[A-Za-z]{3,}")
_CONTINUES = re.compile(r"^(?:and|or|but|so|then|using|with|to|of|in|for|by|because|which|that)\b")
_GIVEN_OR_FIND = re.compile(r"^\s*(?:given|find)\s*:", re.IGNORECASE)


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
    if any(_GIVEN_OR_FIND.match(point) for point in points) and not any(
        character.isdigit() for point in points for character in point
    ):
        faults.append(
            f"{where}: 'Given' and 'Find' labels are for a problem with numbers; for this "
            "question write one point: the question as the teacher would ask it aloud"
        )
    return faults
