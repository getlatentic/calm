"""A revision holds only what changes; it is merged into the part as the writer is shown it."""

from __future__ import annotations

import pytest

from calm.drafts.draft import Draft, DraftError
from calm.drafts.lesson import LessonUnit
from calm.drafts.merge_patch import ItemKeyError, merged, merged_value
from calm.json_types import JsonObject
from calm.specification.parts import PartSchema, Unit

STORED: JsonObject = {
    "theme": "Large numbers",
    "intro": {"title": "Recall", "content": "Old", "activities": {"#1": {"a": 1}, "#2": {"a": 2}}},
}


def test_an_object_is_merged_into_the_one_stored_and_the_rest_is_kept() -> None:
    assert merged(STORED, {"intro": {"content": "New"}}) == {
        "theme": "Large numbers",
        "intro": {
            "title": "Recall",
            "content": "New",
            "activities": {"#1": {"a": 1}, "#2": {"a": 2}},
        },
    }


def test_a_list_or_text_takes_the_place_of_the_old_one_and_null_removes_a_field() -> None:
    changed = merged(
        STORED, {"theme": "Millions", "intro": {"activities": [{"a": 3}], "title": None}}
    )
    assert changed == {"theme": "Millions", "intro": {"content": "Old", "activities": [{"a": 3}]}}


def test_the_stored_part_is_left_as_it_was() -> None:
    merged(STORED, {"intro": {"content": "New"}})
    assert STORED["intro"]["content"] == "Old"  # type: ignore[index]


def test_a_change_that_is_not_an_object_is_passed_on_for_the_schema_to_refuse() -> None:
    assert merged_value(STORED, "text") == "text"


def test_an_item_named_by_its_id_is_merged_and_the_others_kept() -> None:
    shown: JsonObject = {"slides": {"#1": {"title": "A", "body": "a"}, "#4": {"title": "B"}}}

    assert merged(shown, {"slides": {"#4": {"body": "b"}}}) == {
        "slides": {"#1": {"title": "A", "body": "a"}, "#4": {"title": "B", "body": "b"}}
    }


def test_null_at_an_id_removes_the_item_and_new_items_follow_the_others() -> None:
    shown: JsonObject = {"slides": {"#1": {"title": "A"}, "#2": {"title": "B"}}}

    changed = merged(shown, {"slides": {"+1": {"title": "C"}, "#1": None}})

    assert changed == {"slides": {"#2": {"title": "B"}, "+1": {"title": "C"}}}


def test_items_are_added_to_an_empty_list() -> None:
    assert merged({"slides": []}, {"slides": {"+1": {"title": "A"}}}) == {
        "slides": {"+1": {"title": "A"}}
    }


@pytest.mark.parametrize("key", ["#3", "2", "title"])
def test_a_key_that_names_no_item_is_refused_with_the_items_there_are(key: str) -> None:
    shown: JsonObject = {"slides": {"#1": {"points": {"#2": {"p": "a"}, "#5": {"p": "b"}}}}}

    with pytest.raises(ItemKeyError) as refused:
        merged(shown, {"slides": {"#1": {"points": {key: {"p": "c"}}}}})

    assert str(refused.value) == (
        f"slides.#1.points has no item {key}: its items are #2, #5. Change those by their IDs,"
        " add items at the end under +1, +2, or after an item under its ID and +1, as #3+1"
    )


def test_by_place_a_list_changes_the_items_in_order_and_adds_the_rest() -> None:
    shown: JsonObject = {"items": {"#1": {"a": 1, "b": 2}}}

    assert merged(shown, {"items": [{"b": 9}, {"a": 5, "b": 6}]}, by_place=True) == {
        "items": {"#1": {"a": 1, "b": 9}, "+1": {"a": 5, "b": 6}}
    }
    assert merged(shown, {"items": [{"b": 9}]}) == {"items": [{"b": 9}]}


class _Spec:
    """Two text fields every part must have."""

    def schema_for(self, _unit: Unit) -> PartSchema:
        return PartSchema.from_record(
            [
                {"name": "title", "description": "A heading", "type": "text"},
                {"name": "body", "description": "The text", "type": "text"},
            ]
        )


class _ListSpec:
    """A list of steps, each with a title and a body."""

    def schema_for(self, _unit: Unit) -> PartSchema:
        return PartSchema.from_record(
            [
                {
                    "name": "steps",
                    "description": "The steps",
                    "type": "items",
                    "fields": [
                        {"name": "title", "description": "A heading", "type": "text"},
                        {"name": "body", "description": "The text", "type": "text"},
                    ],
                }
            ]
        )


def _draft(part: JsonObject) -> Draft:
    return Draft(
        draft_id="D1",
        type="t",
        kind="k",
        spec_revision=1,
        plan_version_id=None,
        session_id="S",
        unit=Unit.LESSON,
        units=(LessonUnit("u1", "One", Unit.LESSON),),
        parts={"u1": part},
    )


def test_a_draft_part_is_revised_by_sending_only_the_field_that_changes() -> None:
    draft = _draft({"title": "Kept", "body": "Old"})

    stored = draft.put("u1", {"body": "New"}, _Spec(), replace=True)  # type: ignore[arg-type]

    assert stored == {"title": "Kept", "body": "New"}
    assert draft.parts["u1"] == {"title": "Kept", "body": "New"}


def test_a_draft_shows_its_lists_keyed_by_ids_and_stores_them_plain() -> None:
    draft = _draft({"steps": [{"title": "A", "body": "a"}, {"title": "B", "body": "b"}]})

    shown = draft.put("u1", {"steps": {"#2": {"body": "new"}}}, _ListSpec(), replace=True)  # type: ignore[arg-type]

    assert shown == {
        "steps": {"#1": {"title": "A", "body": "a"}, "#2": {"title": "B", "body": "new"}}
    }
    assert draft.parts["u1"] == {
        "steps": [{"title": "A", "body": "a"}, {"title": "B", "body": "new"}]
    }


def test_an_id_still_names_its_item_after_an_item_before_it_is_removed() -> None:
    draft = _draft({"steps": [{"title": f"S{n}", "body": "x"} for n in range(1, 4)]})
    spec = _ListSpec()

    draft.put("u1", {"steps": {"#1": None}}, spec, replace=True)  # type: ignore[arg-type]
    shown = draft.put("u1", {"steps": {"#3": {"body": "changed"}}}, spec, replace=True)  # type: ignore[arg-type]

    assert shown == {
        "steps": {"#2": {"title": "S2", "body": "x"}, "#3": {"title": "S3", "body": "changed"}}
    }


def test_an_added_item_takes_a_new_id_that_a_removed_one_never_gives_back() -> None:
    draft = _draft({"steps": [{"title": "A", "body": "a"}, {"title": "B", "body": "b"}]})
    spec = _ListSpec()

    draft.put("u1", {"steps": {"#2": None}}, spec, replace=True)  # type: ignore[arg-type]
    shown = draft.put("u1", {"steps": {"+1": {"title": "C", "body": "c"}}}, spec, replace=True)  # type: ignore[arg-type]

    assert list(shown["steps"]) == ["#1", "#3"]  # type: ignore[arg-type]


def test_one_items_changed_fields_are_merged_when_the_whole_list_would_be_refused() -> None:
    draft = _draft({"steps": [{"title": "One", "body": "Old"}]})

    shown = draft.put("u1", {"steps": [{"body": "New"}]}, _ListSpec(), replace=True)  # type: ignore[arg-type]

    assert shown == {"steps": {"#1": {"title": "One", "body": "New"}}}


def test_a_refusal_names_items_as_the_writer_did() -> None:
    draft = _draft({"steps": [{"title": "A", "body": "a"}]})

    with pytest.raises(DraftError, match=r"steps\.\+1\.title: is required"):
        draft.put("u1", {"steps": {"+1": {"body": "b"}}}, _ListSpec(), replace=True)  # type: ignore[arg-type]
    with pytest.raises(DraftError, match="steps has no item 2: its items are #1"):
        draft.put("u1", {"steps": {"2": {"body": "b"}}}, _ListSpec(), replace=True)  # type: ignore[arg-type]
    assert draft.parts["u1"] == {"steps": [{"title": "A", "body": "a"}]}


class _NestedSpec:
    """Slides, each with a title and a list of points."""

    def schema_for(self, _unit: Unit) -> PartSchema:
        point = [{"name": "point", "description": "A line", "type": "text"}]
        slide = [
            {"name": "title", "description": "A heading", "type": "text"},
            {"name": "points", "description": "Its lines", "type": "items", "fields": point},
        ]
        return PartSchema.from_record(
            [{"name": "slides", "description": "The slides", "type": "items", "fields": slide}]
        )


def test_a_list_read_in_order_that_names_an_unknown_item_is_refused_for_that_item() -> None:
    draft = _draft({"slides": [{"title": "A", "points": [{"point": "a"}]}]})
    change = {"slides": [{"points": {"0": {"point": "b"}}}]}

    with pytest.raises(DraftError, match=r"slides\.#1\.points has no item 0: its items are #2"):
        draft.put("u1", change, _NestedSpec(), replace=True)  # type: ignore[arg-type]


def test_a_points_id_sent_under_the_slides_changes_that_point() -> None:
    draft = _draft({"slides": [{"title": "A", "points": [{"point": "a"}, {"point": "b"}]}]})

    shown = draft.put("u1", {"slides": {"#3": {"point": "B"}}}, _NestedSpec(), replace=True)  # type: ignore[arg-type]

    assert shown == {
        "slides": {"#1": {"title": "A", "points": {"#2": {"point": "a"}, "#3": {"point": "B"}}}}
    }


def test_a_new_item_under_an_items_id_and_plus_goes_right_after_that_item() -> None:
    shown: JsonObject = {"slides": {"#1": {"t": "A"}, "#2": {"t": "B"}}}

    changed = merged(
        shown, {"slides": {"+1": {"t": "end"}, "#1+2": {"t": "A2"}, "#1+1": {"t": "A1"}}}
    )

    assert list(changed["slides"]) == ["#1", "#1+2", "#1+1", "#2", "+1"]  # type: ignore[arg-type]


def test_a_new_item_after_an_item_the_list_lacks_is_refused() -> None:
    with pytest.raises(ItemKeyError, match="slides has no item #9\\+1"):
        merged({"slides": {"#1": {"t": "A"}}}, {"slides": {"#9+1": {"t": "B"}}})


def test_a_slide_inserted_after_another_takes_the_next_id_in_place() -> None:
    draft = _draft({"steps": [{"title": "A", "body": "a"}, {"title": "C", "body": "c"}]})

    shown = draft.put("u1", {"#1+1": {"title": "B", "body": "b"}}, _ListSpec(), replace=True)  # type: ignore[arg-type]

    assert shown == {
        "steps": {
            "#1": {"title": "A", "body": "a"},
            "#3": {"title": "B", "body": "b"},
            "#2": {"title": "C", "body": "c"},
        }
    }
