r"""LLM output text hygiene helpers.

Tools for cleaning the small, recurring messes LLM output leaves behind when
it lands in a typed Pydantic model:

- JSON-style escape sequences that arrive as backslash-pairs rather than the
  characters they encode (e.g. ``\n`` instead of a real newline). Decoded
  generically without hardcoded case-by-case rules.
- LaTeX math regions (``$…$`` / ``$$…$$``) that share the backslash-escape
  syntax with JSON (``\times``, ``\frac``, ``\\``) and must stay intact for
  the downstream math renderer.

The decoding is math-region-aware: math runs are passed through verbatim;
only the text between (and outside) them is decoded.
"""

from __future__ import annotations

import re

# Math runs delimited by ``$…$`` / ``$$…$$`` OR ``\(…\)`` / ``\[…\]``. The LLM
# emits the LaTeX-style ``\(…\)`` / ``\[…\]`` delimiters in practice, so both
# families MUST be recognised — otherwise the JSON-escape decode below mangles
# LaTeX commands inside them (``\frac`` -> form-feed + ``rac``, ``\times`` ->
# tab + ``imes``). Inline ``$…$`` is one logical run with no further unescaped
# ``$``; everything tolerates newlines so wrapped math survives.
_MATH_RUN_RE = re.compile(
    r"(\$\$.*?\$\$|\$(?:\\\$|[^$])+?\$|\\\(.*?\\\)|\\\[.*?\\\])",
    re.DOTALL,
)


def _is_math_run(part: str) -> bool:
    """Whether a split part is a math run (passed through the decode verbatim)."""
    return part.startswith(("$", "\\(", "\\["))


# Standard JSON / Python string-escape sequences. ``\u`` reads a 4-digit hex
# codepoint; the simple single-character escapes map to their corresponding
# control characters. A trailing backslash with no follow-on is left alone so
# we never silently swallow data.
_JSON_ESCAPE_RE = re.compile(r"\\(u[0-9a-fA-F]{4}|[nrtbf\"\\/])")
_SIMPLE_ESCAPES = {
    "n": "\n",
    "r": "\r",
    "t": "\t",
    "b": "\b",
    "f": "\f",
    '"': '"',
    "\\": "\\",
    "/": "/",
}


def _decode_one(match: re.Match[str]) -> str:
    seq = match.group(1)
    if seq.startswith("u"):
        return chr(int(seq[1:], 16))
    return _SIMPLE_ESCAPES.get(seq, match.group(0))


def decode_llm_json_escapes(text: str) -> str:
    r"""Decode JSON-style escape sequences outside LaTeX math regions.

    Handles every JSON escape (``\n``, ``\r``, ``\t``, ``\b``, ``\f``, ``\"``,
    ``\\``, ``\/``, ``\uXXXX``) the LLM might leave behind as literal text.
    Math regions (``$…$`` / ``$$…$$`` and ``\(…\)`` / ``\[…\]``) are passed
    through unchanged because LaTeX shares the escape syntax (``\times``,
    ``\frac``, ``\\``) and must not be decoded.

    Idempotent: re-running on already-decoded text is a no-op because none of
    the decoded outputs match the escape pattern again.

    Args:
        text: LLM-authored text — typed model field, manifest content, etc.

    Returns:
        The same text with JSON escapes outside math decoded; math regions
        and unknown escape sequences are left untouched.
    """
    if not text:
        return text
    parts = _MATH_RUN_RE.split(text)
    out: list[str] = []
    for part in parts:
        if _is_math_run(part):
            out.append(part)
        else:
            out.append(_JSON_ESCAPE_RE.sub(_decode_one, part))
    return "".join(out)


# Control characters a math-blind decode produced from LaTeX command escapes
# inside a math run (``\frac`` -> form-feed + ``rac``, ``\times`` -> tab +
# ``imes``, etc). Only the escapes the decoder recognised (n r t b f) can occur.
_CTRL_TO_ESCAPE = {"\n": r"\n", "\r": r"\r", "\t": r"\t", "\b": r"\b", "\f": r"\f"}


def repair_math_control_chars(text: str) -> str:
    r"""Reverse a math-blind escape-decode INSIDE LaTeX math runs.

    An earlier :func:`decode_llm_json_escapes` that only recognised ``$…$``
    math corrupted ``\(…\)`` / ``\[…\]`` runs — ``\frac`` became form-feed +
    ``rac``. Within math runs only, convert those control characters back to
    their backslash escapes so the LaTeX command is restored; text outside math
    is left untouched (its decoded newlines are intentional). Idempotent: clean
    math (no control characters) is a no-op.
    """
    if not text:
        return text
    parts = _MATH_RUN_RE.split(text)
    out: list[str] = []
    for part in parts:
        if _is_math_run(part):
            for char, escape in _CTRL_TO_ESCAPE.items():
                part = part.replace(char, escape)
        out.append(part)
    return "".join(out)
