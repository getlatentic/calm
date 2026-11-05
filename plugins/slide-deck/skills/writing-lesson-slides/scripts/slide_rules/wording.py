"""How a slide's points are written in LaTeX: words stay outside the formulas."""

from __future__ import annotations

import re

from slide_rules.json_types import JsonObject, JsonValue

_MATHS = re.compile(r"\$([^$]*)\$")
_TEXT = re.compile(r"\\text\{[^{}]*\}")
_COMMAND = re.compile(r"\\[A-Za-z]+")
_WORD = re.compile(r"[A-Za-z]{3,}")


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
    """Each point of a slide that sets words inside a formula; each names its slide."""
    return [
        f"{where}: {point[:50]!r} has words inside $ signs; write words as plain text, and "
        "put a unit or a word inside a formula in \\text{}"
        for point in _points(slide)
        if _has_words_in_maths(point)
    ]
