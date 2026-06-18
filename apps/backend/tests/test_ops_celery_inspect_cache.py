"""The ops panel polls /health and /tasks every ~5s, and each Celery
``inspector.X()`` is a broadcast that blocks for the whole timeout. These tests
pin the shared-snapshot optimisation: ``worker_health`` and ``list_tasks`` take a
single cached inspect pass between them (so the duplicate active/reserved
broadcasts collapse), repeat reads within the TTL reuse it, and action lookups
(``find_task_for_execution``) bypass the cache so they act on the current state.

The Celery control API is mocked — no broker or DB needed; the point is the
SHAPE and COUNT of the inspect broadcasts, which is what made the panel slow.
"""

from __future__ import annotations

from unittest.mock import MagicMock

import app.domains.ops.application.celery_ops as celery_ops


def _fake_inspector(
    *,
    ping: dict | None = None,
    active: dict | None = None,
    reserved: dict | None = None,
    queues: dict | None = None,
) -> MagicMock:
    inspector = MagicMock()
    inspector.ping.return_value = ping or {}
    inspector.active.return_value = active or {}
    inspector.reserved.return_value = reserved or {}
    inspector.active_queues.return_value = queues or {}
    return inspector


def _patch_inspect(monkeypatch, inspector_factory) -> dict[str, int]:
    """Patch celery control.inspect; return a dict counting how many passes it made."""
    celery_ops._snapshot_cache = None  # isolate from other tests
    calls = {"n": 0}

    def fake_inspect(timeout: float | None = None) -> MagicMock:
        calls["n"] += 1
        return inspector_factory()

    monkeypatch.setattr(celery_ops.celery_app.control, "inspect", fake_inspect)
    return calls


def test_health_and_tasks_share_one_snapshot(monkeypatch) -> None:
    calls = _patch_inspect(
        monkeypatch,
        lambda: _fake_inspector(
            ping={"w1": {"ok": "pong"}},
            active={"w1": [{"id": "t1", "name": "experiments.run", "args": ["EXE-abc123"]}]},
            reserved={"w1": []},
            queues={"w1": [{"name": "artefacts"}]},
        ),
    )

    health = celery_ops.worker_health()
    tasks = celery_ops.list_tasks()

    assert calls["n"] == 1  # both views read ONE shared inspect pass, not 4 + 2
    assert health == [
        {"name": "w1", "online": True, "queues": ["artefacts"], "active": 1, "reserved": 0}
    ]
    assert [t["task_id"] for t in tasks] == ["t1"]
    assert tasks[0]["execution_id"] == "EXE-abc123"  # parsed from the task args


def test_snapshot_reused_within_ttl(monkeypatch) -> None:
    calls = _patch_inspect(
        monkeypatch,
        lambda: _fake_inspector(queues={"w1": [{"name": "artefacts"}]}),
    )

    celery_ops.worker_health()
    celery_ops.worker_health()

    assert calls["n"] == 1  # the second poll within the TTL hits the cache


def test_find_task_for_execution_bypasses_cache(monkeypatch) -> None:
    calls = _patch_inspect(
        monkeypatch,
        lambda: _fake_inspector(
            active={"w1": [{"id": "t9", "name": "experiments.run", "args": ["EXE-deadbeef"]}]}
        ),
    )

    celery_ops.worker_health()  # populates the cache (pass 1)
    task_id = celery_ops.find_task_for_execution("EXE-deadbeef")  # fresh → pass 2

    assert task_id == "t9"
    assert calls["n"] == 2  # action lookups never serve a stale cached view
