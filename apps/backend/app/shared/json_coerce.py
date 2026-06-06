"""Shared coercion helpers for untyped JSONB / DSPy payloads.

Guards the boundary where data arrives as a bare ``object`` (a JSONB column or an
LLM output) and must be narrowed before use. Consolidated from ~16 local copies
(see docs/audit.md).
"""

from __future__ import annotations

from collections.abc import Iterable, Mapping
from typing import cast

from app.shared.json_types import JsonObject, JsonValue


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


def as_json_array(items: Iterable[JsonValue]) -> list[JsonValue]:
    """Widen an iterable of JSON values to a ``JsonValue`` list.

    Bridges list invariance: a ``list[str]`` / ``list[JsonObject]`` is genuinely a
    JSON value but is not assignable to a ``JsonValue`` slot, so storing one inside
    a ``JsonObject`` needs this always-safe upcast.
    """
    return cast("list[JsonValue]", list(items))


def as_json_object(value: Mapping[str, JsonValue]) -> JsonObject:
    """Widen a string-keyed mapping of JSON values to a ``JsonObject``.

    The dict analogue of ``as_json_array`` — bridges dict value-invariance for a
    one-level mapping whose values are already JSON.
    """
    return cast(JsonObject, dict(value))
