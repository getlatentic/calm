"""When a draft the second reader has read may be submitted."""

from __future__ import annotations

from app.domains.content_engine.mcp.readings import Readings

PARTS = {"s1": {"title": "a"}}


def test_a_draft_never_read_may_not_be_submitted() -> None:
    assert Readings().refusal("d", PARTS) is not None


def test_a_draft_read_with_no_errors_may_be_submitted() -> None:
    readings = Readings()
    readings.record("d", PARTS, {"s1": []})
    assert readings.refusal("d", PARTS) is None


def test_a_draft_changed_since_it_was_read_may_not_be_submitted() -> None:
    readings = Readings()
    readings.record("d", PARTS, {"s1": []})
    assert readings.refusal("d", {"s1": {"title": "b"}}) is not None


def test_a_draft_with_errors_waits_until_the_rounds_are_spent() -> None:
    readings = Readings(rounds=3)
    for _ in range(2):
        readings.record("d", PARTS, {"s1": ["wrong"]})
        assert readings.refusal("d", PARTS) is not None
    readings.record("d", PARTS, {"s1": ["wrong"]})
    assert readings.refusal("d", PARTS) is None


def test_the_least_recently_read_drafts_are_dropped_past_the_cap() -> None:
    readings = Readings(most_drafts=2)
    for draft_id in ("a", "b", "c"):
        readings.record(draft_id, PARTS, {"s1": []})
    assert readings.refusal("a", PARTS) is not None
    assert readings.refusal("c", PARTS) is None


def test_an_unchanged_part_keeps_the_errors_found_in_it() -> None:
    readings = Readings()
    readings.record("d", {"s1": {"title": "a"}, "s2": {"title": "x"}}, {"s1": ["wrong"], "s2": []})
    now = {"s1": {"title": "a"}, "s2": {"title": "y"}}
    assert readings.unchanged("d", now) == {"s1": ["wrong"]}


def test_a_draft_never_read_has_no_unchanged_parts() -> None:
    assert Readings().unchanged("d", PARTS) == {}
