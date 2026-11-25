"""What a public self-study guest may do, and how a quick check is drawn and read."""

from __future__ import annotations

import hashlib
from collections.abc import Sequence
from dataclasses import dataclass
from datetime import timedelta
from enum import StrEnum

from calm.learners.building import EXTEND_AT_OR_ABOVE, REMEDIATE_BELOW


class CheckKind(StrEnum):
    #: The lesson's multiple-choice class test: marked against its answer key.
    CHOICE = "choice"
    #: The lesson's open classwork: the learner sees the model answer and marks themselves.
    SELF_MARKED = "self_marked"


class SelfMark(StrEnum):
    RIGHT = "right"
    WRONG = "wrong"


class SessionStatus(StrEnum):
    CHECKING = "checking"
    WRITING = "writing"
    READY = "ready"
    FAILED = "failed"


#: The personaliser adapts a section only when two questions on its objective were marked.
QUESTIONS_PER_OBJECTIVE = 2
#: A lesson is offered when its quick check can adapt at least one section.
MIN_QUICK_CHECK = QUESTIONS_PER_OBJECTIVE

WINDOW = timedelta(hours=1)
#: New guests from one address per hour; a classroom behind one address fits well inside it.
GUESTS_PER_ADDRESS = 30
#: Notes one guest may start per hour.
SESSIONS_PER_GUEST = 6
#: Questions about notes one guest may ask per hour.
QUESTIONS_PER_GUEST = 40
MAX_QUESTION_CHARS = 500
#: The answer a learner gives when they do not know: marked not right, with no misconception.
UNSURE = "unsure"


@dataclass(frozen=True)
class CheckItem:
    """A class-test question as the quick check draws from it."""

    item_id: str
    objective_id: str
    objective_order: int


def draw_quick_check(items: Sequence[CheckItem]) -> list[str]:
    """Two questions per objective, objectives in lesson order, each objective's in its own order.

    An objective with fewer than two questions is left out: the personaliser would keep its
    class section anyway, so asking about it would cost the learner time for nothing.
    """
    by_objective: dict[str, list[CheckItem]] = {}
    for item in items:
        by_objective.setdefault(item.objective_id, []).append(item)
    drawn: list[str] = []
    for objective_items in sorted(
        by_objective.values(), key=lambda group: group[0].objective_order
    ):
        if len(objective_items) >= QUESTIONS_PER_OBJECTIVE:
            drawn.extend(item.item_id for item in objective_items[:QUESTIONS_PER_OBJECTIVE])
    return drawn


def overall_band(correct: int, total: int) -> str:
    """The band the whole quick check points to, by the thresholds a class test uses."""
    mastery = correct / total if total else 0.0
    if mastery < REMEDIATE_BELOW:
        return "remediate"
    if mastery < EXTEND_AT_OR_ABOVE:
        return "reinforce"
    return "extend"


def hash_secret(value: str) -> str:
    return hashlib.sha256(value.encode("utf-8")).hexdigest()
