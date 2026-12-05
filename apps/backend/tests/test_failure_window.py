"""A client that fails too often inside the window is blocked until its failures age out."""

from __future__ import annotations

from app.shared.failure_window import FailureWindow


def test_a_key_is_blocked_at_the_limit_and_free_again_when_the_failures_age_out() -> None:
    window = FailureWindow(limit=3, window_seconds=60, max_keys=10)

    for second in (0, 10, 20):
        assert not window.blocked("a", second)
        window.record("a", second)

    assert window.blocked("a", 30)
    assert not window.blocked("b", 30), "another key is not affected"
    assert not window.blocked("a", 70), "the first failure has left the window"
    assert window.blocked("a", 79) is False


def test_the_least_recently_failing_keys_are_forgotten_past_the_cap() -> None:
    window = FailureWindow(limit=1, window_seconds=60, max_keys=2)

    for number, key in enumerate(("a", "b", "c")):
        window.record(key, number)

    assert not window.blocked("a", 3), "the oldest key was dropped"
    assert window.blocked("b", 3) and window.blocked("c", 3)
