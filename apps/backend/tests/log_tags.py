"""The log tags a model call made at this point would be recorded under."""

from typing import Any

from calm.generation_log import current_tags


def active_log_tags() -> dict[str, Any]:
    return current_tags()
