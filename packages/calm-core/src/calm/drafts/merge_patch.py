"""A change to a part, written as only what changes (a JSON merge patch, RFC 7386).

The change is merged into the part as a writer is shown it, where each list is an object of its
items keyed by ID (``calm.drafts.item_ids``). An object in the change is merged into the object it
names, key by key, and a null removes the key. Any other value, a list included, takes the place
of what was there.

An object sent where a list is changes the items it names: ``{"slides": {"#3": {"title": "..."}}}``
changes that slide's title and keeps every other slide, and a null at an ID removes the item.
Items sent under ``+1``, ``+2`` are added after the others, in that order, and under ``#3+1``,
``#3+2`` right after item #3. A key that names no item of the list is refused.

Read ``by_place``, a list sent where a list of no more items is held is instead read as changes
to its items in order, each merged into the item at the same place, with any further items added.
A draft reads a change that way only when the plain reading leaves the part invalid, as when a
writer sends each item's changed fields as a list.
"""

from __future__ import annotations

from calm.drafts.item_ids import NEW_MARK, anchor_of, is_items, is_new
from calm.json_types import JsonObject, JsonValue


class ItemKeyError(ValueError):
    """A change names an item its list does not have; the message lists the items it has."""


def merged(
    before: JsonObject, change: JsonObject, *, by_place: bool = False, where: str = ""
) -> JsonObject:
    """``before`` with ``change`` applied; neither is modified."""
    result = dict(before)
    for key, value in change.items():
        if value is None:
            result.pop(key, None)
        else:
            path = f"{where}.{key}" if where else key
            result[key] = _merged_value(result.get(key), value, by_place=by_place, where=path)
    return result


def _merged_value(before: JsonValue, value: JsonValue, *, by_place: bool, where: str) -> JsonValue:
    if isinstance(value, dict):
        if isinstance(before, dict) and is_items(before):
            return _items_changed(before, value, by_place=by_place, where=where)
        if before == [] and value and all(is_new(key) and not anchor_of(key) for key in value):
            return _items_changed({}, value, by_place=by_place, where=where)
        if isinstance(before, dict):
            return merged(before, value, by_place=by_place, where=where)
    if by_place and isinstance(value, list) and isinstance(before, dict) and is_items(before):
        if len(value) >= len(before):
            return _changed_in_order(before, value, where=where)
    return value


def _items_changed(
    before: JsonObject, change: JsonObject, *, by_place: bool, where: str
) -> JsonObject:
    """``before`` with the items ``change`` names by ID merged or removed, and its new items."""
    unknown = [key for key in change if _names_no_item(key, before)]
    if unknown:
        raise ItemKeyError(_no_such_item(where, unknown[0], list(before)))
    added: dict[str | None, list[tuple[str, JsonValue]]] = {}
    for key, item in change.items():
        if is_new(key) and item is not None:
            added.setdefault(anchor_of(key), []).append((key, item))
    result: JsonObject = {}
    for key, item in before.items():
        if key not in change:
            result[key] = item
        elif change[key] is not None:
            result[key] = _merged_value(
                item, change[key], by_place=by_place, where=f"{where}.{key}"
            )
        result.update(added.get(key, []))
    result.update(added.get(None, []))
    return result


def _names_no_item(key: str, before: JsonObject) -> bool:
    """Whether ``key`` is neither an item of the list nor a new item placed by one."""
    if is_new(key):
        anchor = anchor_of(key)
        return anchor is not None and anchor not in before
    return key not in before


def _changed_in_order(before: JsonObject, items: list[JsonValue], *, where: str) -> JsonObject:
    """Each item of ``items`` merged into the held item at its place; the rest added."""
    result: JsonObject = {}
    for (key, held), item in zip(before.items(), items, strict=False):
        result[key] = _merged_value(held, item, by_place=True, where=f"{where}.{key}")
    for number, item in enumerate(items[len(before) :], start=1):
        result[f"{NEW_MARK}{number}"] = item
    return result


def _no_such_item(where: str, key: str, held: list[str]) -> str:
    if not held:
        return f"{where} has no items yet: add them under +1, +2"
    return (
        f"{where} has no item {key}: its items are {', '.join(held)}. Change those by their IDs,"
        " add items at the end under +1, +2, or after an item under its ID and +1, as #3+1"
    )


def merged_value(stored: JsonObject, change: object, *, by_place: bool = False) -> object:
    """The part a revision asks for: the change merged into ``stored`` when it is an object.

    Anything else is passed on unchanged, for the part's schema to refuse.
    """
    if isinstance(change, dict):
        changed: dict[str, JsonValue] = change
        return merged(stored, changed, by_place=by_place)
    return change
