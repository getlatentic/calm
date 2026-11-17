"""Narrowing a decoded JSON value to an object whose fields can be read by name."""

from __future__ import annotations

from typing import TypeGuard


def is_json_object(value: object) -> TypeGuard[dict[str, object]]:
    """True for a dict keyed by strings, the shape every decoded JSON object has.

    ``isinstance(value, dict)`` alone leaves the key type unknown, so a checker cannot let
    ``value.get("field")`` through; the key check is what makes the narrowing true.
    """
    return isinstance(value, dict) and all(isinstance(key, str) for key in value)
