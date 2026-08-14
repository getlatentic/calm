"""/ops/health must report relay liveness, not only worker and queue health.

The heartbeat is stamped by every completed relay pass, and for one sprint nothing read it:
a stopped timer was invisible until a teacher noticed a pack had never generated. These tests
hold the endpoint to reporting it, so the signal cannot go unread again.

The Celery inspect calls are patched out — this is a transport test, and their own behaviour
is covered in ``test_ops_celery_inspect_cache.py``.
"""

from __future__ import annotations

from datetime import datetime, timedelta, timezone

import pytest
from fastapi.testclient import TestClient

from app.domains.ops.api import routes as ops_routes
from app.domains.ops.api.deps import launch_relay_heartbeat, pending_launch_events
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, get_actor

client = TestClient(app)

_TEST_ADMIN = Actor(role="admin", auth_id="code|admin-1", full_name="Admin One")
NOW = datetime(2026, 8, 14, 12, 0, tzinfo=timezone.utc)


async def _noop_enforce(*_args, **_kwargs) -> None:
    """Allow every call — the Casbin layer has its own tests in ``test_authz.py``."""


def _at(stamp: str | None) -> datetime | None:
    """The JSON stamps come back Z-suffixed; compare the instants, not the spelling."""
    return None if stamp is None else datetime.fromisoformat(stamp)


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


@pytest.fixture
def relay_health(monkeypatch):
    """Serve /ops/health with the relay signals a test chooses and no broker behind it."""
    monkeypatch.setattr(authz, "enforce", _noop_enforce)
    monkeypatch.setattr(ops_routes.celery_ops, "worker_health", list)
    monkeypatch.setattr(ops_routes.celery_ops, "queue_depths", list)
    monkeypatch.setattr(ops_routes, "utc_now", lambda: NOW)
    app.dependency_overrides[get_actor] = lambda: _TEST_ADMIN

    def serve(heartbeat: _Heartbeat, pending: _Pending) -> dict:
        app.dependency_overrides[launch_relay_heartbeat] = lambda: heartbeat
        app.dependency_overrides[pending_launch_events] = lambda: pending
        response = client.get("/ops/health")
        assert response.status_code == 200
        return response.json()["launch_relay"]

    yield serve
    app.dependency_overrides.clear()


def test_health_reports_a_relay_that_just_ran_with_nothing_waiting(relay_health) -> None:
    relay = relay_health(_Heartbeat(NOW - timedelta(seconds=5)), _Pending(None))

    assert _at(relay["last_success_at"]) == NOW - timedelta(seconds=5)
    assert relay["last_error_at"] is None
    assert relay["oldest_pending_age_seconds"] is None


def test_a_stopped_timer_is_visible_as_a_stale_success_beside_a_waiting_intent(
    relay_health,
) -> None:
    """Nothing ran, so nothing failed — the absence of an error is the signal."""
    relay = relay_health(
        _Heartbeat(NOW - timedelta(hours=3)),
        _Pending(NOW - timedelta(hours=2)),
    )

    assert _at(relay["last_success_at"]) == NOW - timedelta(hours=3)
    assert relay["last_error_at"] is None
    assert relay["oldest_pending_age_seconds"] == pytest.approx(7200)


def test_a_failing_relay_is_visible_as_a_fresh_error_beside_a_waiting_intent(
    relay_health,
) -> None:
    relay = relay_health(
        _Heartbeat(NOW - timedelta(hours=1), error=NOW - timedelta(seconds=5)),
        _Pending(NOW - timedelta(minutes=30)),
    )

    assert _at(relay["last_error_at"]) == NOW - timedelta(seconds=5)
    assert relay["oldest_pending_age_seconds"] == pytest.approx(1800)
