"""A part's list items have IDs a writer names them by; the part is stored with plain lists."""

from __future__ import annotations

from calm.drafts.item_ids import ItemIds, fits, held, ids_for, shown, shown_path
from calm.json_types import JsonObject

PART: JsonObject = {
    "title": "Fractions",
    "slides": [
        {"title": "A", "points": [{"point": "a1"}, {"point": "a2"}]},
        {"title": "B", "points": [{"point": "b1"}]},
    ],
}


def test_ids_count_up_through_the_whole_part_in_the_order_items_are_written() -> None:
    assert shown(PART, ids_for(PART).tree) == {
        "title": "Fractions",
        "slides": {
            "#1": {"title": "A", "points": {"#2": {"point": "a1"}, "#3": {"point": "a2"}}},
            "#4": {"title": "B", "points": {"#5": {"point": "b1"}}},
        },
    }
    assert ids_for(PART).next == 6


def test_a_part_shown_with_ids_is_stored_as_it_was() -> None:
    ids = ids_for(PART)

    plain, kept = held(shown(PART, ids.tree), ids.next)

    assert plain == PART
    assert kept == ids


def test_new_items_take_the_next_ids_or_keep_their_keys_while_pending() -> None:
    sent: JsonObject = {"slides": {"#4": {"title": "B"}, "+1": {"title": "C", "points": ["c1"]}}}

    assert shown(*_stored(sent, 9)) == {
        "slides": {"#4": {"title": "B"}, "#9": {"title": "C", "points": {"#10": "c1"}}}
    }
    pending = held(sent, 9, pending=True)[1]
    assert shown_path("slides.1.points.0", pending.tree) == "slides.+1.points.0"


def test_a_path_into_the_stored_part_is_named_by_ids() -> None:
    tree = ids_for(PART).tree

    assert shown_path("slides.1.points.0.point", tree) == "slides.#4.points.#5.point"
    assert shown_path("title", tree) == "title"


def test_ids_fit_only_the_part_they_were_given_for() -> None:
    ids = ids_for(PART)
    one_fewer = {**PART, "slides": PART["slides"][:1]}  # type: ignore[index]

    assert fits(PART, ids.tree)
    assert not fits(one_fewer, ids.tree)


def test_ids_read_back_as_they_were_kept() -> None:
    ids = ids_for(PART)

    assert ItemIds.from_record(ids.to_record()) == ids


def _stored(sent: JsonObject, first: int) -> tuple[object, object]:
    plain, ids = held(sent, first)
    return plain, ids.tree


def test_an_item_added_after_ids_the_writer_sent_takes_an_id_not_yet_given() -> None:
    first, ids = held({"slides": {"#1": {"title": "A"}, "#2": {"title": "B"}}}, 1)
    added = {"slides": {**shown(first, ids.tree)["slides"], "+1": {"title": "C"}}}

    plain, after = held(added, ids.next)

    assert ids.next == 3
    assert shown(plain, after.tree) == {
        "slides": {"#1": {"title": "A"}, "#2": {"title": "B"}, "#3": {"title": "C"}}
    }
