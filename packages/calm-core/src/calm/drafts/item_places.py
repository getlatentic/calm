"""A change's item IDs, each put where its item is in the part.

An ID is unique across a part (``calm.drafts.item_ids``), so it names one item wherever a writer
sends it. Writers send an item's ID at the top of a change, or under the list that holds the
item's list, as often as under its own list: ``{"#8": {"point": "..."}}`` and
``{"slides": {"#8": {"point": "..."}}}`` both name point #8 of a slide. Each such ID is moved to
its item's place, so the change is merged as if it had been sent there.
"""

from __future__ import annotations

import re

from calm.drafts.item_ids import is_items
from calm.json_types import JsonObject, JsonValue

_ID_KEY = re.compile(r"#[0-9]+")

Path = tuple[str, ...]


class MisplacedItemError(ValueError):
    """An item ID that names no item of the part, sent away from any list."""


def placed(shown: JsonObject, change: JsonObject) -> JsonObject:
    """``change`` with each item ID sent away from its item's list moved to the item's place.

    An ID that names no item of the part is left where it was sent when a list is there, for
    the merge to refuse with that list's IDs, and refused here otherwise.
    """
    places = _item_places(shown, ())
    kept, misplaced = _split(shown, change, places)
    for key, value in misplaced:
        if key not in places:
            raise MisplacedItemError(
                f"{key} names no item of this part: name an item by an ID the draft shows"
            )
        _put(kept, places[key], value)
    return kept


def _item_places(value: JsonValue, path: Path) -> dict[str, Path]:
    """Where each item of ``value`` is: the path of keys from the part down to it."""
    places: dict[str, Path] = {}
    if not isinstance(value, dict):
        return places
    for key, inner in value.items():
        if is_items(value):
            places[key] = (*path, key)
        places.update(_item_places(inner, (*path, key)))
    return places


def _split(
    held: JsonValue, change: JsonObject, places: dict[str, Path]
) -> tuple[JsonObject, list[tuple[str, JsonValue]]]:
    """``change`` without the IDs sent away from their items' lists, and those IDs."""
    kept: JsonObject = {}
    misplaced: list[tuple[str, JsonValue]] = []
    for key, value in change.items():
        held_here = held.get(key) if isinstance(held, dict) else None
        if _ID_KEY.fullmatch(key) and _away(held, key, places):
            misplaced.append((key, value))
        elif isinstance(value, dict) and isinstance(held_here, dict):
            kept[key], inner = _split(held_here, value, places)
            misplaced += inner
        else:
            kept[key] = value
    return kept, misplaced


def _away(held: JsonValue, key: str, places: dict[str, Path]) -> bool:
    """Whether ID ``key`` was sent away from its list: where no list is, or under another list.

    An unknown ID under a list stays, for the merge to refuse with that list's IDs.
    """
    if not (isinstance(held, dict) and is_items(held)):
        return True
    return key not in held and key in places


def _put(change: JsonObject, path: Path, value: JsonValue) -> None:
    """Merge ``value`` into ``change`` at ``path``, making the objects on the way."""
    node = change
    for key in path[:-1]:
        inner = node.setdefault(key, {})
        if not isinstance(inner, dict):
            raise MisplacedItemError(
                f"{path[-1]} is in {'.'.join(path[:-1])}, which the change also sends whole"
            )
        node = inner
    last = path[-1]
    earlier = node.get(last)
    node[last] = _joined(earlier, value) if last in node else value


def _joined(earlier: JsonValue, value: JsonValue) -> JsonValue:
    """Two changes to one item, as one; ``value`` wins where both set a field."""
    if isinstance(earlier, dict) and isinstance(value, dict):
        joined = dict(earlier)
        for key, inner in value.items():
            joined[key] = _joined(joined[key], inner) if key in joined else inner
        return joined
    return value
