"""The numbers a material's text writes, as the checks of every kind of material read them."""

from __future__ import annotations

import re

#: A comma groups thousands only before exactly three digits, so 10,000 is one number while a
#: list written without spaces, as in 1/3,2/5, keeps 3 and 2 apart.
_NUMBER = re.compile(r"\d{1,3}(?:,\d{3})+(?![\d,])(?:\.\d+)?|\d+(?:\.\d+)?")


def numbers_in(text: str) -> list[str]:
    """Each number ``text`` writes, in order, without its thousands commas."""
    return [found.replace(",", "") for found in _NUMBER.findall(text)]
