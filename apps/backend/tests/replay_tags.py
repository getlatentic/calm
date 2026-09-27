"""The replay tags a model call made at this point would be recorded under."""

from typing import Any

from app.domains.replay.application.recorder import current_tags


def active_replay_tags() -> dict[str, Any]:
    return current_tags()
