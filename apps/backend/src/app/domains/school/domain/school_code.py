"""A school's code: made from its name, unique, and never shown to people."""

from __future__ import annotations

import re

MAX_CODE_LENGTH = 32
_FALLBACK = "SCHOOL"


def code_base(name: str) -> str:
    """The name in capitals, with every run of other characters turned into one ``-``."""
    base = re.sub(r"[^A-Z0-9]+", "-", name.upper()).strip("-")
    # Room for a "-NN" ending when another school already has the base.
    return base[: MAX_CODE_LENGTH - 4].rstrip("-") or _FALLBACK


def free_code(base: str, taken: set[str]) -> str:
    """``base``, or ``base-2``, ``base-3`` … whichever no school has yet."""
    if base not in taken:
        return base
    suffix = 2
    while f"{base}-{suffix}" in taken:
        suffix += 1
    return f"{base}-{suffix}"
