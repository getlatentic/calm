"""A spec's part schema: what a writer is shown is exactly what the app accepts."""

from __future__ import annotations

import pytest

from app.domains.artefacts.core.domain.parts import (
    PartInvalidError,
    PartSchema,
    PartSchemaError,
)
from app.domains.artefacts.core.domain.specification import ContentSpecification

WORKED_EXAMPLES = [
    {"name": "title", "description": "A heading for the learner", "type": "text"},
    {
        "name": "examples",
        "description": "Worked examples, each solved step by step",
        "type": "items",
        "fields": [
            {"name": "problem", "description": "The problem", "type": "markdown"},
            {"name": "solution", "description": "The working and answer", "type": "markdown"},
        ],
    },
    {"name": "tips", "description": "Short reminders", "type": "list", "required": False},
]


def test_a_part_is_stored_stripped_and_without_unset_optional_fields() -> None:
    schema = PartSchema.from_record(WORKED_EXAMPLES)

    stored = schema.validate(
        {"title": "  Adding fractions ", "examples": [{"problem": "1/4 + 2/4", "solution": "3/4"}]}
    )

    assert stored == {
        "title": "Adding fractions",
        "examples": [{"problem": "1/4 + 2/4", "solution": "3/4"}],
    }


def test_a_part_that_misses_the_schema_says_every_place_it_misses() -> None:
    schema = PartSchema.from_record(WORKED_EXAMPLES)

    with pytest.raises(PartInvalidError) as invalid:
        schema.validate({"title": "", "examples": [{"problem": "x"}], "extra": 1})

    assert invalid.value.problems == [
        "title: must be text that is not empty",
        "examples.0.solution: is required",
        "extra: is not a field of this part",
    ]


def test_the_json_schema_a_writer_reads_is_the_one_that_checks() -> None:
    schema = PartSchema.from_record(WORKED_EXAMPLES).json_schema()

    assert schema["required"] == ["title", "examples"]
    assert schema["additionalProperties"] is False
    example = schema["properties"]["examples"]["items"]
    assert example["required"] == ["problem", "solution"]
    assert example["additionalProperties"] is False
    assert schema["properties"]["tips"] == {
        "description": "Short reminders",
        "type": "array",
        "minItems": 1,
        "items": {"type": "string", "minLength": 1},
    }


def test_a_part_that_is_not_an_object_or_has_an_empty_list_is_refused() -> None:
    schema = PartSchema.from_record(WORKED_EXAMPLES)

    with pytest.raises(PartInvalidError) as not_an_object:
        schema.validate(["title"])
    with pytest.raises(PartInvalidError) as empty:
        schema.validate({"title": "T", "examples": []})

    assert not_an_object.value.problems == ["the part: must be an object"]
    assert empty.value.problems == ["examples: must be a list with at least one item"]


@pytest.mark.parametrize(
    ("fields", "problem"),
    [
        ([], "a part has at least one field"),
        ([{"name": "Title", "description": "d", "type": "text"}], "snake_case"),
        ([{"name": "t", "description": " ", "type": "text"}], "needs a description"),
        ([{"name": "t", "description": "d", "type": "items"}], "needs fields of its own"),
        ([{"name": "t", "description": "d", "type": "table"}], "table"),
        (
            [
                {"name": "t", "description": "d", "type": "text"},
                {"name": "t", "description": "d", "type": "text"},
            ],
            "repeats field names: t",
        ),
        ([{"name": "t", "description": "d", "type": "text", "required": False}], "required"),
    ],
)
def test_a_schema_a_writer_could_not_follow_is_refused(fields: list, problem: str) -> None:
    with pytest.raises(PartSchemaError, match=problem):
        PartSchema.from_record(fields)


def test_an_engine_spec_states_its_structure_from_its_parts_unless_given() -> None:
    spec = ContentSpecification.from_record(
        {
            "kind": "worked_examples",
            "revision": 1,
            "material": "worked examples",
            "audience": "{reader}",
            "levels": ["class_level"],
            "requirements": ["Show every step."],
            "unit": "plan_step",
            "parts": WORKED_EXAMPLES,
        }
    )

    assert spec.structure == (
        "title: A heading for the learner",
        "examples: Worked examples, each solved step by step (each with problem, solution)",
        "tips: Short reminders (optional)",
    )
    assert ContentSpecification.from_record(spec.to_record()) == spec


def test_unit_and_parts_are_set_together() -> None:
    with pytest.raises(ValueError, match="unit and parts are set together"):
        ContentSpecification.from_record(
            {
                "kind": "worked_examples",
                "revision": 1,
                "material": "m",
                "audience": "a",
                "levels": ["class_level"],
                "structure": ["s"],
                "requirements": ["r"],
                "parts": WORKED_EXAMPLES,
            }
        )
