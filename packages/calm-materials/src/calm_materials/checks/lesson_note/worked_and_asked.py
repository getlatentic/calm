"""A step that works a problem as an example and then sets the same problem to the class."""

from __future__ import annotations

import re

from calm_materials.checks.numbers import numbers_in

from .across_steps import Steps, same_problem, texts_of
from .config import PRACTISED, WORKED

_SHOWN = 70
#: How a problem says what to do with its numbers, in signs or in words.
_OPERATIONS = {
    "+": re.compile(r"\+|\b(add|plus|sum|total)\b", re.IGNORECASE),
    "-": re.compile(r"[−–]|\s-\s|\b(subtract|minus|take away|difference)\b", re.IGNORECASE),
    "×": re.compile(r"[×*]|\b(multiply|times|product)\b", re.IGNORECASE),
    "÷": re.compile(r"÷|\b(divide|divided|quotient|share)\b", re.IGNORECASE),
}


def _problem(asked: str) -> str:
    """A problem as its numbers, in the order it gives them, and what it does with them.

    The order and the operation tell ``1/4 + 2/4`` from ``2/4 − 1/4``, which share their
    numbers but not their answer; a problem with fewer than two numbers is told by its words.
    """
    numbers = numbers_in(asked)
    if len({*numbers}) < 2:
        return same_problem(asked)
    operations = "".join(sign for sign, said in _OPERATIONS.items() if said.search(asked))
    return f"{' '.join(numbers)} {operations}"


def _worked(part: dict[str, object]) -> set[str]:
    return {_problem(problem) for problem in texts_of(part, WORKED, "problem")}


def questions_worked_already(steps: Steps) -> list[str]:
    """Each question for the class whose problem the same step already works as an example."""
    issues: list[str] = []
    for step, part in steps:
        worked = _worked(part)
        for field, name in PRACTISED:
            issues.extend(
                f"{step}: the question {question[:_SHOWN]!r} is the problem of a worked example "
                "in this step, so the class would copy the answer; set a question with numbers "
                "of its own"
                for question in texts_of(part, field, name)
                if _problem(question) in worked
            )
    return issues
