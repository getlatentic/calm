"""What one material's part for one plan step shows on the board, by the material's kind."""

from __future__ import annotations

from collections.abc import Callable, Iterator
from dataclasses import dataclass, field
from itertools import islice

from calm.json_types import JsonObject, JsonValue

from app.domains.content_engine.application.lesson_board.text import short

#: The most lines a cell shows, and the most characters in each.
MOST_LINES = 3
LINE_CHARS = 120
#: A string longer than this is prose, not a line the fallback shows.
_SHORT_STRING = 300


@dataclass(frozen=True)
class CellText:
    title: str | None = None
    lines: list[str] = field(default_factory=list)
    #: How many of the kind's own items the part holds, such as slides; none when it has none.
    count: int | None = None


def _lines(texts: list[str]) -> list[str]:
    shown = (short(text, LINE_CHARS) for text in texts)
    return [line for line in shown if line][:MOST_LINES]


def _string(value: JsonValue) -> str:
    return value if isinstance(value, str) else ""


def _list(value: JsonValue) -> list[JsonValue]:
    return value if isinstance(value, list) else []


def lesson_note_text(part: JsonObject) -> CellText:
    """What goes on the board, then the first teaching point."""
    points = _list(part.get("teaching_points"))
    first_point = _string(points[0]) if points else ""
    return CellText(lines=_lines([_string(part.get("on_the_board")), first_point]))


def slide_deck_text(part: JsonObject) -> CellText:
    """The first slide's title, then the titles of the slides after it."""
    slides = [slide for slide in _list(part.get("slides")) if isinstance(slide, dict)]
    titles = [_string(slide.get("title")) for slide in slides]
    first = short(titles[0], LINE_CHARS) if titles else ""
    return CellText(first or None, _lines(titles[1:]), len(slides))


def _strings(value: JsonValue) -> Iterator[str]:
    """Every string in the value, depth first, in the order its keys were written."""
    if isinstance(value, str):
        yield value
    elif isinstance(value, dict):
        for item in value.values():
            yield from _strings(item)
    elif isinstance(value, list):
        for item in value:
            yield from _strings(item)


def any_kind_text(part: JsonObject) -> CellText:
    """The first two short strings in the part."""
    found = (text for text in _strings(part) if text.strip() and len(text) <= _SHORT_STRING)
    return CellText(lines=_lines(list(islice(found, 2))))


#: The kinds whose parts the board reads in a way of their own; every other kind reads alike.
_BY_KIND: dict[str, Callable[[JsonObject], CellText]] = {
    "lesson_note": lesson_note_text,
    "slide_deck": slide_deck_text,
}


def cell_text(kind: str, part: JsonObject) -> CellText:
    return _BY_KIND.get(kind, any_kind_text)(part)
