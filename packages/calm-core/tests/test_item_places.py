"""An item ID names its item wherever a writer sends it in a change."""

from __future__ import annotations

import pytest

from calm.drafts.item_places import MisplacedItemError, placed
from calm.json_types import JsonObject

SHOWN: JsonObject = {
    "title": "Fractions",
    "slides": {
        "#1": {"title": "A", "points": {"#2": {"point": "a1"}, "#3": {"point": "a2"}}},
        "#4": {"title": "B", "points": {"#5": {"point": "b1"}}},
    },
}


def test_an_id_under_its_own_list_stays_where_it_was_sent() -> None:
    change: JsonObject = {"slides": {"#4": {"points": {"#5": {"point": "new"}}}}}

    assert placed(SHOWN, change) == change


def test_a_points_id_sent_under_the_slides_is_moved_to_its_slide() -> None:
    change: JsonObject = {"slides": {"#3": {"point": "new"}, "#4": {"title": "C"}}}

    assert placed(SHOWN, change) == {
        "slides": {"#4": {"title": "C"}, "#1": {"points": {"#3": {"point": "new"}}}}
    }


def test_an_id_sent_at_the_top_of_the_change_is_moved_to_its_item() -> None:
    change: JsonObject = {"#4": {"title": "C"}, "#5": None, "title": "Ordering fractions"}

    assert placed(SHOWN, change) == {
        "title": "Ordering fractions",
        "slides": {"#4": {"title": "C", "points": {"#5": None}}},
    }


def test_two_changes_to_one_item_are_joined() -> None:
    change: JsonObject = {"slides": {"#1": {"title": "Z"}}, "#1": {"points": {"#2": None}}}

    assert placed(SHOWN, change) == {"slides": {"#1": {"title": "Z", "points": {"#2": None}}}}


def test_an_unknown_id_under_a_list_is_left_for_the_merge_to_refuse() -> None:
    change: JsonObject = {"slides": {"#9": {"title": "C"}}}

    assert placed(SHOWN, change) == change


def test_an_unknown_id_away_from_any_list_is_refused() -> None:
    with pytest.raises(MisplacedItemError, match="#9 names no item of this part"):
        placed(SHOWN, {"#9": {"title": "C"}})


def test_an_id_inside_a_list_the_change_also_sends_whole_is_refused() -> None:
    with pytest.raises(MisplacedItemError, match="#2 is in slides.#1.points"):
        placed(SHOWN, {"slides": {"#1": {"points": [{"point": "x"}]}}, "#2": {"point": "y"}})
