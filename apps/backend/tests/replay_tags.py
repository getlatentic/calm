"""The replay tags a model call made at this point would be recorded under."""

from typing import Any

from app.domains.replay.application.recorder import _replay_context


def active_replay_tags() -> dict[str, Any]:
    return dict(_replay_context.get() or {})
