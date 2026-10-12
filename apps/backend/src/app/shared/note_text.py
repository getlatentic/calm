"""Text a lesson note must not carry: the app's own record ids, and the writer's second thoughts."""

from __future__ import annotations

import re

_DASH = "‐‑‒–—―-"
#: A textbook record the lesson plan cites, such as ch01-b044-i01 (any dash the model typed).
_RECORD = rf"ch\d{{2}}[{_DASH}]b\d{{3}}(?:[{_DASH}][a-z]\d{{2}})?"
_BRACKETED = re.compile(
    rf"\s*[(\[]\s*(?:(?:textbook\s+)?records?\s+)?{_RECORD}\s*[)\]]", re.IGNORECASE
)
_NAMED = re.compile(rf"\b(?:the\s+)?(?:textbook\s+)?records?\s+{_RECORD}", re.IGNORECASE)
_BARE = re.compile(rf"\b{_RECORD}", re.IGNORECASE)
_SECOND_THOUGHT = re.compile(
    r"\b(?:wait[,.!]|actually,\s+(?:we|i)\s+(?:made|need|should)|let(?:'s|\s+us|\s+me)\s+(?:re-?compute|re-?check|"
    r"try again)|oops|on second thought|that is wrong|i made a mistake|we made a mistake)",
    re.IGNORECASE,
)


def without_record_ids(text: str) -> str:
    """The text with the plan's textbook record ids taken out, leaving the sentence readable."""
    text = _BRACKETED.sub("", text)
    text = _NAMED.sub("the textbook", text)
    return _BARE.sub("the textbook", text)


def corrects_itself(text: str) -> bool:
    """The writer's own correction is left in the text: "Wait, this contradicts…"."""
    return _SECOND_THOUGHT.search(text) is not None
