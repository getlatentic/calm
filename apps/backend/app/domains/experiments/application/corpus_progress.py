"""Publish term-corpus lesson-plan generation progress to a per-workspace Redis channel.

Mirrors synthetic_progress: the batch generation task calls ``publish_corpus_progress``
as it works; the WS endpoint subscribes to ``corpus_plans:{workspace_id}`` and forwards
each event to the research view so a long 12-lesson generation streams live.
"""

from __future__ import annotations

import json

from app.infra.redis_client import get_redis_client
from app.shared.json_types import JsonObject


def corpus_channel(workspace_id: str) -> str:
    """Redis pub/sub channel for one workspace's term-plan generation progress."""
    return f"corpus_plans:{workspace_id}"


def publish_corpus_progress(workspace_id: str, event: JsonObject) -> None:
    """Best-effort publish of one progress event (never raises — progress is non-critical)."""
    try:
        client = get_redis_client()
        client.publish(corpus_channel(workspace_id), json.dumps(event))
    except Exception:  # noqa: BLE001  (best-effort progress publish; never fail the job)
        return
