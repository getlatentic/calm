from app.domains.content_engine.rules.draft_sections import draft_sections, step_parts
from app.shared.json_objects import is_json_object


def test_only_a_dict_keyed_by_strings_is_a_json_object() -> None:
    assert is_json_object({"a": 1})
    assert is_json_object({})
    assert not is_json_object({1: "a"})
    assert not is_json_object([("a", 1)])
    assert not is_json_object(None)


def test_the_steps_of_a_draft_are_the_sections_whose_part_is_an_object() -> None:
    payload: dict[str, object] = {
        "draft": {
            "sections": [
                {"unit_id": "core1", "part": {"title": "Place value"}},
                {"unit_id": "core2", "part": "not an object"},
                "not a section",
            ]
        }
    }
    assert len(draft_sections(payload)) == 2
    assert step_parts(payload) == [("core1", {"title": "Place value"})]
    assert step_parts({"draft": None}) == []
