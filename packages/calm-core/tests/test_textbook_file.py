"""A textbook is read from a JSON Lines file: the plan's sources and the passages it cites."""

from __future__ import annotations

import asyncio
from pathlib import Path

import pytest

from calm.sources import SourceError, TextbookFile, reference_record_id

LESSON = Path(__file__).parent / "lesson"


def test_every_line_is_a_textbook_record_the_plan_generator_reads() -> None:
    records = TextbookFile(LESSON / "textbook.jsonl").records

    assert [record["record_id"] for record in records][:2] == ["fr-add-01", "fr-add-02"]
    assert {record["type"] for record in records} == {"textbook_record"}


def test_a_citation_is_answered_with_the_passage_of_the_record_it_names() -> None:
    textbook = TextbookFile(LESSON / "textbook.jsonl")
    cited = ["Adding fractions (fr-add-01)", "A chapter title only", "Missing (no-such-id)"]

    passages = asyncio.run(textbook.excerpts_for(cited))

    assert list(passages) == ["fr-add-01"]
    assert passages["fr-add-01"].startswith("When two fractions have the same denominator")
    assert reference_record_id("Adding fractions (fr-add-01)") == "fr-add-01"


def test_a_line_that_is_not_a_record_names_its_line(tmp_path: Path) -> None:
    bad = tmp_path / "textbook.jsonl"
    bad.write_text('{"record_id": "a"}\n{"title": "no id"}\n', encoding="utf-8")

    with pytest.raises(SourceError, match="textbook.jsonl:2"):
        TextbookFile(bad)
