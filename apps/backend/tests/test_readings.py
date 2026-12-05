"""When a draft the second reader has read may be submitted."""

from __future__ import annotations

from app.domains.content_engine.mcp.readings import Readings

PARTS = {"s1": {"title": "a"}}


def test_a_draft_never_read_may_not_be_submitted() -> None:
    assert Readings().refusal("d", PARTS) is not None


def test_a_draft_read_with_no_errors_may_be_submitted() -> None:
    readings = Readings()
    readings.record("d", PARTS, [])
    assert readings.refusal("d", PARTS) is None


def test_a_draft_changed_since_it_was_read_may_not_be_submitted() -> None:
    readings = Readings()
    readings.record("d", PARTS, [])
    assert readings.refusal("d", {"s1": {"title": "b"}}) is not None


def test_a_draft_with_errors_waits_until_the_rounds_are_spent() -> None:
    readings = Readings(rounds=3)
    for _ in range(2):
        readings.record("d", PARTS, ["wrong"])
        assert readings.refusal("d", PARTS) is not None
    readings.record("d", PARTS, ["wrong"])
    assert readings.refusal("d", PARTS) is None


def test_the_least_recently_read_drafts_are_dropped_past_the_cap() -> None:
    readings = Readings(most_drafts=2)
    for draft_id in ("a", "b", "c"):
        readings.record(draft_id, PARTS, [])
    assert readings.refusal("a", PARTS) is not None
    assert readings.refusal("c", PARTS) is None
