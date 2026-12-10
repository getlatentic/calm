"""A change to a stored part, written as only what changes (a JSON merge patch, RFC 7386).

An object in the change is merged into the object it names, key by key. Any other value, a list
included, takes the place of what was there. A null removes the key.

An object sent where a list is stored changes items of that list by their place, counted from
0: ``{"slides": {"2": {"title": "..."}}}`` changes the third slide's title and keeps every other
slide. A null there removes the item. A writer then sends one item's change, not the whole list.

Read ``by_place``, a list as long as the one stored is instead read as changes to its items, each
merged into the item at the same place. A draft reads a change that way only when the plain
reading leaves the part invalid, as when a writer sends one item's changed fields.
"""

from __future__ import annotations

from calm.json_types import JsonObject, JsonValue


def merged(stored: JsonObject, change: JsonObject, *, by_place: bool = False) -> JsonObject:
    """``stored`` with ``change`` applied; neither is modified."""
    result = dict(stored)
    for key, value in change.items():
        if value is None:
            result.pop(key, None)
        else:
            result[key] = _merged_value(result.get(key), value, by_place=by_place)
    return result


def _merged_value(before: JsonValue, value: JsonValue, *, by_place: bool) -> JsonValue:
    if isinstance(value, dict) and isinstance(before, dict):
        return merged(before, value, by_place=by_place)
    if isinstance(value, dict) and isinstance(before, list) and _places(value, len(before)):
        return _items_changed(before, value, by_place=by_place)
    if (
        by_place
        and isinstance(value, list)
        and isinstance(before, list)
        and len(value) == len(before)
    ):
        return [
            _merged_value(old, new, by_place=True) for old, new in zip(before, value, strict=True)
        ]
    return value


def _places(change: JsonObject, length: int) -> bool:
    """Whether every key of ``change`` is the place of an item in a list of ``length``."""
    return bool(change) and all(key.isdigit() and int(key) < length for key in change)


def _items_changed(before: list[JsonValue], change: JsonObject, *, by_place: bool) -> JsonValue:
    """``before`` with each item named by its place in ``change`` merged, or removed by a null."""
    items = list(before)
    for key, value in change.items():
        if value is not None:
            items[int(key)] = _merged_value(before[int(key)], value, by_place=by_place)
    removed = {int(key) for key, value in change.items() if value is None}
    return [item for place, item in enumerate(items) if place not in removed]


def merged_value(stored: JsonObject, change: object, *, by_place: bool = False) -> object:
    """The part a revision asks for: the change merged into ``stored`` when it is an object.

    Anything else is passed on unchanged, for the part's schema to refuse.
    """
    if isinstance(change, dict):
        changed: dict[str, JsonValue] = change
        return merged(stored, changed, by_place=by_place)
    return change
