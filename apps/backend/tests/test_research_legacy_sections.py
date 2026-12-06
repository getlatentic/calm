import pytest
from pydantic import ValidationError

from research.legacy_sections import read_section


def _section(*blocks: dict, practice: list[dict] | None = None) -> dict:
    raw: dict = {
        "section_id": "s1",
        "title": "Common multiples",
        "lesson_objective_id": "lop01",
        "blocks": list(blocks),
    }
    if practice is not None:
        raw["practice"] = practice
    return raw


def _block(block_type: str, text: str) -> dict:
    return {
        "block_id": f"b-{block_type}",
        "block_type": block_type,
        "text": text,
        "lesson_objective_id": "lop01",
    }


def test_a_section_in_todays_schema_reads_unchanged() -> None:
    raw = _section(
        _block("explanation", "A multiple of 4 is 4 times a whole number."),
        practice=[{"prompt": "List three multiples of 4.", "answer": "4, 8, 12"}],
    )

    read = read_section(raw)

    assert read.retired_blocks == 0
    assert read.section.model_dump(exclude_defaults=True) == raw


def test_a_june_practice_block_stays_as_labelled_prose_with_its_text() -> None:
    june = "Practice: Write the first three common multiples of 4 and 6."

    read = read_section(_section(_block("explanation", "Intro."), _block("practice", june)))

    assert read.retired_blocks == 1
    assert read.section.practice == []
    assert [(b.block_type, b.text) for b in read.section.blocks] == [
        ("explanation", "Intro."),
        ("explanation", f"**Practice**\n\n{june}"),
    ]


def test_a_june_reflection_block_stays_as_labelled_prose() -> None:
    read = read_section(_section(_block("reflection", "What did you find hard?")))

    assert read.retired_blocks == 1
    assert read.section.blocks[0].text == "**Reflection**\n\nWhat did you find hard?"


def test_a_block_type_neither_schema_had_still_fails() -> None:
    with pytest.raises(ValidationError):
        read_section(_section(_block("quiz", "Q1")))
