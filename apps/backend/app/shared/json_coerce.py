"""Shared coercion helpers for untyped JSONB / DSPy payloads.

Guards the boundary where data arrives as a bare ``object`` (a JSONB column or an
LLM output) and must be narrowed before use. Consolidated from ~16 local copies
(see docs/audit.md).
"""

from __future__ import annotations

from typing import cast

from app.shared.json_types import JsonObject


def as_object(value: object) -> JsonObject | None:
    """Return ``value`` as a JSON object, or ``None`` if it is not a dict."""
    if not isinstance(value, dict):
        return None
    return cast(JsonObject, value)


def as_object_list(value: object) -> list[object]:
    """Return ``value`` as a list (items unfiltered), or ``[]`` if not a list."""
    if not isinstance(value, list):
        return []
    return cast(list[object], value)


def as_objects(value: object) -> list[JsonObject]:
    """Return ``value`` as a list of JSON objects, dropping any non-dict items."""
    if not isinstance(value, list):
        return []
    return [cast(JsonObject, item) for item in value if isinstance(item, dict)]


def as_str_list(value: object) -> list[str]:
    """Return ``value`` as a list of stripped, non-empty strings, or ``[]``."""
    if not isinstance(value, list):
        return []
    return [str(item).strip() for item in value if str(item).strip()]


def as_text(value: object) -> str | None:
    """Return ``value`` as a stripped, non-empty string, or ``None``."""
    if not isinstance(value, str):
        return None
    text = value.strip()
    return text or None


def first_text(raw: JsonObject, keys: tuple[str, ...]) -> str | None:
    """First key in ``keys`` whose value is non-empty text, else ``None``."""
    for key in keys:
        text = as_text(raw.get(key))
        if text is not None:
            return text
    return None

