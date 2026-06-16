"""Publish synthetic-test progress to a per-experiment Redis channel for the live WS.

Mirrors artefacts.core.application.status_publisher: the synthetic Celery tasks call
``publish_synthetic_progress`` as they work; the experiments WS endpoint subscribes to
``synthetic:{experiment_id}`` and forwards each event to the browser.
"""

from __future__ import annotations

import json

from app.infra.redis_client import get_redis_client
from app.shared.json_types import JsonObject


def synthetic_channel(experiment_id: str) -> str:
    """Redis pub/sub channel for one experiment's synthetic-test progress."""
    return f"synthetic:{experiment_id}"


def publish_synthetic_progress(experiment_id: str, event: JsonObject) -> None:
    """Best-effort publish of one progress event (never raises — progress is non-critical)."""
    try:
        client = get_redis_client()
        try:
            client.publish(synthetic_channel(experiment_id), json.dumps(event))
        finally:
            client.close()  # a fresh client per event would otherwise leak a pool
    except Exception:  # noqa: BLE001  (best-effort progress publish; never fail the job)
        pass
