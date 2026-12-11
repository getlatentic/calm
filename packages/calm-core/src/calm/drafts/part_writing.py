"""A part checked against its unit's schema: written whole, or revised by what changes.

Each returns the part to store with the IDs of its list items (``calm.drafts.item_ids``), or
refuses with ``PartRefusedError``, whose message says what to send instead.
"""

from __future__ import annotations

from calm.drafts.item_ids import ItemIds, fits, held, shown, shown_path
from calm.drafts.item_places import MisplacedItemError, placed
from calm.drafts.merge_patch import ItemKeyError, merged_value
from calm.json_types import JsonObject, JsonValue
from calm.specification.part_fields import PartInvalidError
from calm.specification.parts import PartSchema

REVISE_HINT = (
    "To change items of a list, name them by their IDs under the list's name, as"
    ' {"slides": {"#2": {"title": "..."}}}; add items at the end under +1, +2, or right after'
    " an item under its ID and +1, as #2+1; remove one with null."
)


class PartRefusedError(ValueError):
    """A part or a change the schema refuses; nothing was stored."""


def written(schema: PartSchema, part: object, *, formulas: bool) -> tuple[JsonObject, ItemIds]:
    """A unit's first part, as sent whole, with IDs for its items from #1 on."""
    plain, ids = _held(part, 1)
    try:
        valid = schema.validate(plain, formulas=formulas)
    except PartInvalidError as error:
        raise PartRefusedError(
            f"the part does not match its schema: {error}. Nothing was stored: correct it and"
            " call add_part again."
        ) from error
    return valid, _fitted(valid, ids)


def revised(
    schema: PartSchema, stored: JsonObject, ids: ItemIds, change: object, *, formulas: bool
) -> tuple[JsonObject, ItemIds]:
    """``stored`` with ``change`` merged in, as the writer is shown it, checked whole.

    Each item ID is first put where its item is, wherever the writer sent it (``item_places``).

    When the merged part is refused, a list sent where a list is held is tried as changes to
    its items in order (``merge_patch``); an item that reading names by an unknown ID is the
    refusal then, since that is what the writer has to correct.
    """
    current = shown(stored, ids.tree)
    try:
        if isinstance(change, dict) and isinstance(current, dict):
            change = placed(current, change)
    except MisplacedItemError as error:
        raise PartRefusedError(f"{error}. The part is unchanged.") from error
    try:
        return _merged_valid(schema, current, change, ids.next, formulas=formulas, by_place=False)
    except ItemKeyError as error:
        raise PartRefusedError(f"{error}. The part is unchanged.") from error
    except PartInvalidError as error:
        try:
            return _merged_valid(
                schema, current, change, ids.next, formulas=formulas, by_place=True
            )
        except ItemKeyError as in_order:
            raise PartRefusedError(f"{in_order}. The part is unchanged.") from in_order
        except PartInvalidError:
            pass
        problems = _as_shown(error.problems, current, change, ids.next)
        raise PartRefusedError(
            f"the part does not match its schema: {problems}. The part is unchanged. {REVISE_HINT}"
        ) from error


def _merged_valid(
    schema: PartSchema,
    current: JsonValue,
    change: object,
    first: int,
    *,
    formulas: bool,
    by_place: bool,
) -> tuple[JsonObject, ItemIds]:
    base = current if isinstance(current, dict) else {}
    plain, ids = _held(merged_value(base, change, by_place=by_place), first)
    valid = schema.validate(plain, formulas=formulas)
    return valid, _fitted(valid, ids)


def _held(part: object, first: int, *, pending: bool = False) -> tuple[object, ItemIds]:
    if not isinstance(part, dict):
        return part, ItemIds(None, first)
    sent: JsonObject = part
    return held(sent, first, pending=pending)


def _fitted(valid: JsonObject, ids: ItemIds) -> ItemIds:
    """``ids``, unless checking the part changed its lists; then IDs given afresh."""
    return ids if fits(valid, ids.tree) else held(valid, ids.next)[1]


def _as_shown(problems: list[str], current: JsonValue, change: object, first: int) -> str:
    """The schema's problems with each path named as the writer named its items."""
    base = current if isinstance(current, dict) else {}
    try:
        candidate = merged_value(base, change)
    except ItemKeyError:
        return "; ".join(problems)
    tree = _held(candidate, first, pending=True)[1].tree
    return "; ".join(_problem_as_shown(problem, tree) for problem in problems)


def _problem_as_shown(problem: str, tree: JsonValue) -> str:
    path, colon, why = problem.partition(": ")
    return f"{shown_path(path, tree)}{colon}{why}" if colon else problem
