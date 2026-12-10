"""A revision holds only what changes; it is merged into the part stored."""

from __future__ import annotations

from calm.drafts.draft import Draft
from calm.drafts.lesson import LessonUnit
from calm.drafts.merge_patch import merged, merged_value
from calm.specification.parts import PartSchema, Unit

STORED = {
    "theme": "Large numbers",
    "intro": {"title": "Recall", "content": "Old", "activities": [{"a": 1}, {"a": 2}]},
}


def test_an_object_is_merged_into_the_one_stored_and_the_rest_is_kept() -> None:
    assert merged(STORED, {"intro": {"content": "New"}}) == {
        "theme": "Large numbers",
        "intro": {"title": "Recall", "content": "New", "activities": [{"a": 1}, {"a": 2}]},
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


class _Spec:
    """Two text fields every part must have."""

    def schema_for(self, _unit: Unit) -> PartSchema:
        return PartSchema.from_record(
            [
                {"name": "title", "description": "A heading", "type": "text"},
                {"name": "body", "description": "The text", "type": "text"},
            ]
        )


def test_a_draft_part_is_revised_by_sending_only_the_field_that_changes() -> None:
    draft = Draft(
        draft_id="D1",
        type="t",
        kind="k",
        spec_revision=1,
        plan_version_id=None,
        session_id="S",
        unit=Unit.LESSON,
        units=(LessonUnit("u1", "One", Unit.LESSON),),
        parts={"u1": {"title": "Kept", "body": "Old"}},
    )

    stored = draft.put("u1", {"body": "New"}, _Spec(), replace=True)  # type: ignore[arg-type]

    assert stored == {"title": "Kept", "body": "New"}
    assert draft.parts["u1"] == {"title": "Kept", "body": "New"}


def test_by_place_a_list_as_long_as_the_one_stored_changes_its_items() -> None:
    stored = {"items": [{"a": 1, "b": 2}, {"a": 3, "b": 4}]}
    assert merged(stored, {"items": [{"b": 9}, {}]}, by_place=True) == {
        "items": [{"a": 1, "b": 9}, {"a": 3, "b": 4}]
    }
    assert merged(stored, {"items": [{"b": 9}]}, by_place=True) == {"items": [{"b": 9}]}


def test_one_items_changed_fields_are_merged_when_the_whole_list_would_be_refused() -> None:
    draft = Draft(
        draft_id="D1",
        type="t",
        kind="k",
        spec_revision=1,
        plan_version_id=None,
        session_id="S",
        unit=Unit.LESSON,
        units=(LessonUnit("u1", "One", Unit.LESSON),),
        parts={"u1": {"title": "Kept", "body": "Old"}},
    )
    spec = _ListSpec()
    draft.parts["u1"] = {"steps": [{"title": "One", "body": "Old"}]}

    stored = draft.put("u1", {"steps": [{"body": "New"}]}, spec, replace=True)  # type: ignore[arg-type]

    assert stored == {"steps": [{"title": "One", "body": "New"}]}


def test_an_object_of_places_changes_only_those_items_of_a_list() -> None:
    stored = {"slides": [{"title": "A", "body": "a"}, {"title": "B", "body": "b"}]}

    assert merged(stored, {"slides": {"1": {"body": "new"}}}) == {
        "slides": [{"title": "A", "body": "a"}, {"title": "B", "body": "new"}]
    }


def test_a_null_at_a_place_removes_that_item() -> None:
    stored = {"slides": [{"title": "A"}, {"title": "B"}, {"title": "C"}]}

    assert merged(stored, {"slides": {"0": None, "2": {"title": "C2"}}}) == {
        "slides": [{"title": "B"}, {"title": "C2"}]
    }


def test_an_object_naming_no_place_in_the_list_takes_its_place_whole() -> None:
    stored = {"slides": [{"title": "A"}]}

    assert merged(stored, {"slides": {"5": {"title": "F"}}}) == {"slides": {"5": {"title": "F"}}}


def test_a_draft_takes_one_items_change_keyed_by_its_place() -> None:
    draft = Draft(
        draft_id="D1",
        type="t",
        kind="k",
        spec_revision=1,
        plan_version_id=None,
        session_id="S",
        unit=Unit.LESSON,
        units=(LessonUnit("u1", "One", Unit.LESSON),),
        parts={"u1": {"steps": [{"title": "A", "body": "a"}, {"title": "B", "body": "b"}]}},
    )

    stored = draft.put("u1", {"steps": {"1": {"body": "new"}}}, _ListSpec(), replace=True)  # type: ignore[arg-type]

    assert stored == {"steps": [{"title": "A", "body": "a"}, {"title": "B", "body": "new"}]}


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
