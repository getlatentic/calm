"""Read a harness's saved JSON as the shape the harness wrote it in.

Each check raises on a value of another shape, where indexing it would have failed anyway.
"""

from __future__ import annotations

from calm.json_types import JsonObject, JsonValue


def json_object(value: JsonValue) -> JsonObject:
    """The value, which must be a JSON object."""
    if not isinstance(value, dict):
        raise TypeError(f"expected a JSON object, got {type(value).__name__}")
    return value


def json_list(value: JsonValue) -> list[JsonValue]:
    """The value, which must be a JSON array."""
    if not isinstance(value, list):
        raise TypeError(f"expected a JSON array, got {type(value).__name__}")
    return value


def json_str(value: JsonValue) -> str:
    """The value, which must be a JSON string."""
    if not isinstance(value, str):
        raise TypeError(f"expected a JSON string, got {type(value).__name__}")
    return value
