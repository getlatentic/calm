"""The IDs a writer names a part's list items by, which stay fixed while the draft is written.

A part is stored with plain lists. A writer is shown each list as an object of its items keyed by
ID, ``{"slides": {"#1": {...}, "#2": {...}}}``, in the list's order. Removing an item leaves the
other items' IDs as they were, so an edit names the item it means whatever was added or removed
before it. IDs count up through the whole part and are never given twice. A writer adds items
under ``"+1"``, ``"+2"`` after the others, or under ``"#3+1"`` right after item #3; each takes
the next ID when the part is stored.

The IDs of a part are kept as a tree beside it: for an object, its fields that hold lists; for a
list, each item's ID with the tree of that item.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

from calm.json_types import JsonObject, JsonValue

ID_MARK = "#"
NEW_MARK = "+"
_ID_KEY = re.compile(r"#[0-9]+")
#: A new item: ``+1`` goes after the list's items, ``#3+1`` right after item #3.
_NEW_KEY = re.compile(r"(#[0-9]+)?\+[0-9]+")
_POSITION = re.compile(r"[0-9]+")


def is_items(value: JsonValue) -> bool:
    """Whether ``value`` is a list as a writer is shown it: an object keyed by item IDs."""
    return isinstance(value, dict) and bool(value) and all(is_id(k) or is_new(k) for k in value)


def is_id(key: str) -> bool:
    return _ID_KEY.fullmatch(key) is not None


def is_new(key: str) -> bool:
    return _NEW_KEY.fullmatch(key) is not None


def anchor_of(key: str) -> str | None:
    """The item a new item's key puts it after, such as ``#3`` for ``#3+1``; None at the end."""
    found = _NEW_KEY.fullmatch(key)
    return found.group(1) if found else None


@dataclass(frozen=True)
class ItemIds:
    """The IDs of one part's list items, and the next ID to give."""

    tree: JsonValue
    next: int

    def to_record(self) -> JsonObject:
        return {"tree": self.tree, "next": self.next}

    @classmethod
    def from_record(cls, record: JsonObject) -> ItemIds:
        return cls(record.get("tree"), int(str(record.get("next", 1))))


def as_stored(part: JsonValue) -> JsonValue:
    """A part as a writer is shown it, with its lists plain again and its IDs left out."""
    return held(part, 1)[0]


def ids_for(part: JsonValue) -> ItemIds:
    """IDs for a part that has none yet: 1, 2, 3 in the order its items are written."""
    return held(part, 1)[1]


def held(value: JsonValue, first: int, *, pending: bool = False) -> tuple[JsonValue, ItemIds]:
    """The stored form of a part a writer sent, with the IDs of its items.

    Lists shown keyed by ID keep their IDs. Items added under ``+n`` keys, and the items of a list
    sent plain, take new IDs from ``first`` on; with ``pending`` an added item keeps its ``+n``
    key instead, so a refusal names it as the writer did.
    """
    counter = _Counter(first, pending)
    plain, tree = counter.store(value)
    return plain, ItemIds(tree, counter.next)


class _Counter:
    def __init__(self, first: int, pending: bool) -> None:
        self.next = first
        self._pending = pending

    def store(self, value: JsonValue) -> tuple[JsonValue, JsonValue]:
        if is_items(value) and isinstance(value, dict):
            return self._items([(key, is_new(key), item) for key, item in value.items()])
        if isinstance(value, list):
            return self._items([(str(place), True, item) for place, item in enumerate(value)])
        if isinstance(value, dict):
            plain: JsonObject = {}
            tree: JsonObject = {}
            for key, field in value.items():
                plain[key], held_tree = self.store(field)
                if held_tree is not None:
                    tree[key] = held_tree
            return plain, tree or None
        return value, None

    def _items(self, sent: list[tuple[str, bool, JsonValue]]) -> tuple[JsonValue, JsonValue]:
        """Each item stored, with its key: an item's ID comes before the IDs of what it holds."""
        plain: list[JsonValue] = []
        tree: list[JsonValue] = []
        for key, new, item in sent:
            given = self._given(key) if new else self._kept(key)
            stored, item_tree = self.store(item)
            plain.append(stored)
            tree.append([given, item_tree])
        return plain, tree

    def _kept(self, key: str) -> str:
        """An ID the writer sent, which no later new item may be given."""
        self.next = max(self.next, int(key.removeprefix(ID_MARK)) + 1)
        return key

    def _given(self, key: str) -> str:
        """A new item's ID; while pending, the key it was sent under or its place."""
        if self._pending:
            return key
        given = f"{ID_MARK}{self.next}"
        self.next += 1
        return given


def shown(value: JsonValue, tree: JsonValue) -> JsonValue:
    """A stored part as a writer is shown it: each list an object keyed by its items' IDs."""
    if isinstance(value, list):
        keys = _keys(tree, len(value))
        return {key: shown(item, sub) for (key, sub), item in zip(keys, value, strict=True)} or []
    if isinstance(value, dict):
        fields = tree if isinstance(tree, dict) else {}
        return {key: shown(field, fields.get(key)) for key, field in value.items()}
    return value


def _keys(tree: JsonValue, length: int) -> list[tuple[str, JsonValue]]:
    if isinstance(tree, list) and len(tree) == length:
        return [(str(entry[0]), entry[1]) for entry in tree if isinstance(entry, list)]
    return [(str(n), None) for n in range(length)]


def fits(value: JsonValue, tree: JsonValue) -> bool:
    """Whether ``tree`` holds an ID for every list item of ``value``, and no other."""
    if isinstance(value, list):
        if not isinstance(tree, list) or len(tree) != len(value):
            return False
        return all(
            isinstance(entry, list) and fits(item, entry[1])
            for entry, item in zip(tree, value, strict=True)
        )
    if isinstance(value, dict):
        fields = tree if isinstance(tree, dict) else {}
        return set(fields) <= set(value) and all(
            fits(field, fields.get(key)) for key, field in value.items()
        )
    return tree is None


def shown_path(path: str, tree: JsonValue) -> str:
    """A path into a stored part, ``slides.3.title``, as a writer names it: ``slides.#4.title``."""
    steps: list[str] = []
    for step in path.split("."):
        if isinstance(tree, list) and _POSITION.fullmatch(step) and int(step) < len(tree):
            entry = tree[int(step)]
            if isinstance(entry, list):
                steps.append(str(entry[0]))
                tree = entry[1]
                continue
        steps.append(step)
        tree = tree.get(step) if isinstance(tree, dict) else None
    return ".".join(steps)
