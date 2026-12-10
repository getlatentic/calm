"""What a lesson chat's agent is sent back to do when its turn ends with work left."""

from __future__ import annotations

from collections import Counter
from collections.abc import Sequence
from dataclasses import dataclass, field
from enum import StrEnum


class Reason(StrEnum):
    """Why the agent is sent back."""

    OPEN_DRAFT = "open_draft"
    TODO = "todo"


#: How often in a row the agent is sent back for each reason. A to-do follow-up starts new work,
#: so it starts the count of open-draft follow-ups again; the turn's follow-ups stay bounded.
LIMITS = {Reason.OPEN_DRAFT: 3, Reason.TODO: 2}


@dataclass(frozen=True)
class FollowUp:
    reason: Reason
    text: str


@dataclass
class FollowUps:
    """The follow-ups one turn has sent, and whether it may send another."""

    sent: Counter[Reason] = field(default_factory=Counter)

    def allows(self, follow: FollowUp) -> bool:
        return self.sent[follow.reason] < LIMITS[follow.reason]

    def record(self, follow: FollowUp) -> None:
        self.sent[follow.reason] += 1
        if follow.reason is Reason.TODO:
            self.sent[Reason.OPEN_DRAFT] = 0


@dataclass(frozen=True)
class TurnEnd:
    """Where a turn stands when the agent stops: what it left open and what its list holds."""

    open_drafts: Sequence[str]
    todo: Sequence[str]
    todo_written: bool


def follow_up(end: TurnEnd) -> FollowUp | None:
    """The message that sends the agent back, or None when its turn may end.

    A draft it opened and did not save comes first. Then the to-do list it was given: the agent
    either does what it lists or rewrites it with set_todo.
    """
    if end.open_drafts:
        return FollowUp(Reason.OPEN_DRAFT, _unsubmitted(end.open_drafts))
    if end.todo and not end.todo_written:
        return FollowUp(Reason.TODO, _todo_left(end.todo))
    return None


def _unsubmitted(draft_ids: Sequence[str]) -> str:
    return (
        f"Nothing is saved yet: {', '.join(draft_ids)} is still open. Finish it, call "
        "check_parts on it as it now stands, then call submit_draft so the teacher can review "
        "it. Do not say it is saved until submit_draft has succeeded. If you meant to leave it, "
        "say why."
    )


def _todo_left(todo: Sequence[str]) -> str:
    listed = "\n".join(f"- {item}" for item in todo)
    return (
        f"The to-do list still has:\n{listed}\nDo what is left of it now. Then call set_todo "
        "with what is still waiting, or with an empty list when nothing is."
    )
