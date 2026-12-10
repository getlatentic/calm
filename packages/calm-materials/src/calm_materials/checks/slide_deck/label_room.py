"""How much room a drawing's label takes on a slide, so labels set side by side stay apart."""

from __future__ import annotations

import re

#: The size commands and their point sizes; the room a character needs grows with them.
SIZES = {"large": 12.0, "Large": 14.4, "LARGE": 17.28, "huge": 20.74, "Huge": 24.88}
PLAIN_POINTS = 10.0
SIZE_COMMAND = re.compile(r"\\(large|Large|LARGE|huge|Huge)\b")
#: Two labels need this much room, in centimetres, for each character of the longer one, and
#: this much besides, to stand apart.
ROOM_PER_CHARACTER, ROOM_BESIDES = 0.22, 0.3

_COMMAND_WORD = re.compile(r"\\[A-Za-z]+\s*")
_NOT_PRINTED = re.compile(r"[$\s{}]")


def font_scale(text: str) -> float:
    """How much wider than a character of the large size the largest labels in ``text`` are."""
    points = max((SIZES[name] for name in SIZE_COMMAND.findall(text)), default=PLAIN_POINTS)
    return points / SIZES["large"]


def printed_characters(label: str) -> int:
    """The characters a label prints: its text without size commands, maths signs or spaces."""
    return len(_NOT_PRINTED.sub("", _COMMAND_WORD.sub("", label)))


def room_between(left: int, right: int, scale: float) -> float:
    """The distance two labels of ``left`` and ``right`` characters need between their centres."""
    return ROOM_PER_CHARACTER * scale * max(left, right) + ROOM_BESIDES
