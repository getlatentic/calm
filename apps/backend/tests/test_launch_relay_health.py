"""The three health fields must distinguish a dead scheduler from a failing relay.

"Nothing is being dispatched" has two causes and one symptom. A stale last_success_at with
no error means the timer stopped; a fresh one beside a rising pending age means the relay is
running and failing. Reporting only the pending age would conflate them.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest

from app.domains.ops.application.launch_relay_health import read_launch_relay_health

NOW = datetime(2026, 8, 14, 12, 0, tzinfo=timezone.utc)


class _Heartbeat:
    def __init__(self, success: datetime | None, error: datetime | None = None) -> None:
        self._success = success
        self._error = error

    async def last_success_at(self) -> datetime | None:
        return self._success

    async def last_error_at(self) -> datetime | None:
        return self._error


class _Pending:
    def __init__(self, oldest: datetime | None) -> None:
        self._oldest = oldest

    async def oldest_pending_created_at(self) -> datetime | None:
        return self._oldest


@pytest.mark.asyncio
async def test_healthy_relay_reports_a_fresh_pass_and_nothing_waiting() -> None:
    health = await read_launch_relay_health(
        _Heartbeat(NOW - timedelta(seconds=5)), _Pending(None), now=NOW
    )
    assert health.last_success_at == NOW - timedelta(seconds=5)
    assert health.last_error_at is None
    assert health.oldest_pending_age_seconds is None


@pytest.mark.asyncio
async def test_a_stopped_timer_shows_a_stale_success_and_no_error() -> None:
    """Nothing ran, so nothing failed — the absence of an error is the signal."""
    health = await read_launch_relay_health(
        _Heartbeat(NOW - timedelta(hours=3)),
        _Pending(NOW - timedelta(hours=2)),
        now=NOW,
    )
    assert health.last_error_at is None
    assert health.oldest_pending_age_seconds == pytest.approx(7200)
    assert (NOW - health.last_success_at).total_seconds() == pytest.approx(10800)


@pytest.mark.asyncio
async def test_a_running_but_failing_relay_shows_a_fresh_error_beside_a_rising_age() -> None:
    health = await read_launch_relay_health(
        _Heartbeat(NOW - timedelta(hours=1), error=NOW - timedelta(seconds=3)),
        _Pending(NOW - timedelta(minutes=30)),
        now=NOW,
    )
    assert health.last_error_at == NOW - timedelta(seconds=3)
    assert health.oldest_pending_age_seconds == pytest.approx(1800)


@pytest.mark.asyncio
async def test_a_naive_stored_timestamp_is_read_as_utc() -> None:
    """MySQL's DATETIME carries no offset, so the stored value comes back naive."""
    naive = (NOW - timedelta(seconds=90)).replace(tzinfo=None)
    health = await read_launch_relay_health(_Heartbeat(None), _Pending(naive), now=NOW)
    assert health.oldest_pending_age_seconds == pytest.approx(90)


@pytest.mark.asyncio
async def test_a_never_run_relay_reports_no_heartbeat_at_all() -> None:
    health = await read_launch_relay_health(_Heartbeat(None), _Pending(None), now=NOW)
    assert health.last_success_at is None
    assert health.last_error_at is None
