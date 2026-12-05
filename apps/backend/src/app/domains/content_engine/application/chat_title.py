"""A chat's name, taken from what the teacher first asked."""

from __future__ import annotations

import re

#: The longest a name is before it is cut at a word and ended with an ellipsis.
LONGEST = 48

_SENTENCE_END = re.compile(r"[.!?](?:\s|$)")


def auto_title(message: str, limit: int = LONGEST) -> str | None:
    """The first sentence of the message, on one line and cut at a word; none if it says nothing."""
    words = " ".join(message.split())
    if not words:
        return None
    end = _SENTENCE_END.search(words)
    first = words[: end.start()] if end else words
    first = first.strip(" .!?,;:") or words.strip(" .!?,;:")
    if not first:
        return None
    if len(first) <= limit:
        return first
    cut = first[:limit].rsplit(" ", 1)[0] or first[:limit]
    return f"{cut.rstrip(' .,;:')}…"
