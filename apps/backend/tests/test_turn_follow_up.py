"""When a lesson chat sends its agent back before the turn ends."""

from __future__ import annotations

from app.domains.content_engine.application.turn_follow_up import (
    LIMITS,
    FollowUp,
    FollowUps,
    Reason,
    TurnEnd,
    follow_up,
)

SLIDES = ["Make the slides"]


def test_an_unsaved_draft_is_followed_up_first() -> None:
    said = follow_up(TurnEnd(["CDR-1"], SLIDES, todo_written=False))
    assert said is not None and "CDR-1 is still open" in said.text


def test_a_to_do_left_as_it_was_is_followed_up() -> None:
    said = follow_up(TurnEnd([], SLIDES, todo_written=False))
    assert said is not None and said.reason is Reason.TODO
    assert "- Make the slides" in said.text and "set_todo" in said.text


def test_a_to_do_the_agent_rewrote_or_an_empty_one_ends_the_turn() -> None:
    assert follow_up(TurnEnd([], SLIDES, todo_written=True)) is None
    assert follow_up(TurnEnd([], [], todo_written=False)) is None


def test_a_to_do_follow_up_starts_the_count_of_open_draft_follow_ups_again() -> None:
    sent = FollowUps()
    draft = FollowUp(Reason.OPEN_DRAFT, "open")
    todo = FollowUp(Reason.TODO, "todo")
    for _ in range(LIMITS[Reason.OPEN_DRAFT]):
        sent.record(draft)
    assert not sent.allows(draft) and sent.allows(todo)
    sent.record(todo)
    assert sent.allows(draft)
    sent.record(todo)
    assert not sent.allows(todo)
