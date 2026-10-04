"""Find where a piece of text sits in a draft's parts, whatever the type of the content.

A part is plain data by the schema of its unit, so the search needs no knowledge of the type:
it reads every text field and reports the unit and the path of each one that holds the text.
"""

from __future__ import annotations

import re
from collections.abc import Iterator, Mapping
from dataclasses import dataclass

from app.shared.json_types import JsonValue

#: The most places one search reports.
MOST_PLACES = 8
#: The shortest field text that counts as covered by a selection that spans several fields.
_SHORTEST_COVERED = 12
#: The longest text of a place that is reported.
_LONGEST_TEXT = 160
#: The marks of markdown and maths, which a page draws and so a selection does not hold.
_MARKS = re.compile(r"[*_`$]")
_SPACES = re.compile(r"\s+")


@dataclass(frozen=True)
class Place:
    """A text field of a part: its unit, its path in the part, and what it holds."""

    unit_id: str
    path: str
    text: str


def _plain(text: str) -> str:
    return _SPACES.sub(" ", _MARKS.sub("", text)).strip().casefold()


def _leaves(value: JsonValue, path: tuple[str | int, ...]) -> Iterator[tuple[str, str]]:
    if isinstance(value, str):
        yield ".".join(str(step) for step in path), value
    elif isinstance(value, Mapping):
        for key, inner in value.items():
            yield from _leaves(inner, (*path, key))
    elif isinstance(value, list):
        for index, inner in enumerate(value):
            yield from _leaves(inner, (*path, index))


def _clip(text: str) -> str:
    return text if len(text) <= _LONGEST_TEXT else text[: _LONGEST_TEXT - 1].rstrip() + "…"


def locate(parts: Mapping[str, Mapping[str, JsonValue]], text: str) -> list[Place]:
    """The fields that hold ``text``, or, when none does, those a selection of it covers.

    A selection inside one field finds that field. One that runs across several fields finds the
    fields it covers whole, which have enough text to tell them from any other.
    """
    wanted = _plain(text)
    if not wanted:
        return []
    fields = [
        Place(unit_id, path, value)
        for unit_id, part in parts.items()
        for path, value in _leaves(dict(part), ())
    ]
    holding = [place for place in fields if wanted in _plain(place.text)]
    covered = [
        place
        for place in fields
        if len(_plain(place.text)) >= _SHORTEST_COVERED and _plain(place.text) in wanted
    ]
    found = holding or covered
    return [Place(p.unit_id, p.path, _clip(p.text)) for p in found[:MOST_PLACES]]
