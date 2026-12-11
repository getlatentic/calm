"""A step that works a problem as an example and then sets the same problem to the class."""

from __future__ import annotations

from .across_steps import Steps, same_problem, texts_of
from .config import PRACTISED, WORKED

_SHOWN = 70


def _worked(part: dict[str, object]) -> set[str]:
    return {same_problem(problem) for problem in texts_of(part, WORKED, "problem")}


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
                if same_problem(question) in worked
            )
    return issues
