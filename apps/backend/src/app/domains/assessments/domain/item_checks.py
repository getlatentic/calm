"""Whether a written multiple-choice item can be graded as it stands."""

from __future__ import annotations

import re
from collections.abc import Mapping


def _said(text: str) -> str:
    return re.sub(r"\s+", " ", text).strip().casefold()


def is_sound(options: Mapping[str, str], correct_option: str) -> bool:
    """Its answer is one of its options, and no two options say the same thing.

    An item is graded by the letter chosen, so a learner who picks a copy of the answer
    under another letter would be marked wrong for a right answer.
    """
    said = [_said(text) for text in options.values()]
    return correct_option in options and all(said) and len(set(said)) == len(said)
