"""Short plain text for the board: LaTeX and markdown reduced to what reads in one line."""

from __future__ import annotations

import re

_FRACTION = re.compile(r"\\[dt]?frac\{([^{}]*)\}\{([^{}]*)\}")
_WRAPPED = re.compile(r"\\(?:mathrm|text|textbf|textit|mathbf|operatorname)\{([^{}]*)\}")
_COMMAND = re.compile(r"\\([a-zA-Z]+|[,;:! ])")
_MARKUP = re.compile(r"[$`*{}#]")
_SPACE = re.compile(r"\s+")
_SYMBOLS = {
    "times": "×",
    "cdot": "·",
    "div": "÷",
    "pm": "±",
    "le": "≤",
    "leq": "≤",
    "ge": "≥",
    "geq": "≥",
    "neq": "≠",
    "approx": "≈",
    "pi": "π",
    "degree": "°",
    "circ": "°",
    "sqrt": "√",
}
#: Nested fractions are unwrapped from the inside out, this many levels deep.
_FRACTION_DEPTH = 3


def _symbol(match: re.Match[str]) -> str:
    name = match.group(1)
    return _SYMBOLS.get(name, "" if name.isalpha() else " ")


def plain(text: str) -> str:
    r"""The text as one line: ``$\frac{1}{2}$`` reads ``1/2``; other markup is dropped."""
    for _ in range(_FRACTION_DEPTH):
        text = _FRACTION.sub(r"\1/\2", text)
    text = _WRAPPED.sub(r"\1", text)
    text = _COMMAND.sub(_symbol, text)
    text = _MARKUP.sub("", text)
    return _SPACE.sub(" ", text).strip()


def trimmed(text: str, limit: int) -> str:
    """The text cut at a word to at most ``limit`` characters, with an ellipsis when cut."""
    if len(text) <= limit:
        return text
    cut = text[: limit - 1]
    space = cut.rfind(" ")
    return (cut[:space] if space > limit // 2 else cut).rstrip(" ,;:.") + "…"


def short(text: str, limit: int) -> str:
    """``plain`` then ``trimmed``."""
    return trimmed(plain(text), limit)
