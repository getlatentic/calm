"""A textbook is read from a JSON Lines file: the plan's sources and the passages it cites."""

from __future__ import annotations

import asyncio
from pathlib import Path

import pytest

from calm.sources import SourceError, TextbookFile, reference_record_id

RECORDS = (
    '{"record_id": "fr-add-01", "content": "When two fractions have the same denominator, '
    'add the numerators."}\n'
    '{"record_id": "fr-add-02", "record_type": "worked_example", "content": "2/7 + 3/7 = 5/7."}\n'
)


@pytest.fixture
def textbook(tmp_path: Path) -> Path:
    path = tmp_path / "textbook.jsonl"
    path.write_text(RECORDS, encoding="utf-8")
    return path


def test_every_line_is_a_textbook_record_the_plan_generator_reads(textbook: Path) -> None:
    records = TextbookFile(textbook).records

    assert [record["record_id"] for record in records][:2] == ["fr-add-01", "fr-add-02"]
    assert {record["type"] for record in records} == {"textbook_record"}


def test_a_citation_is_answered_with_the_passage_of_the_record_it_names(textbook: Path) -> None:
    records = TextbookFile(textbook)
    cited = ["Adding fractions (fr-add-01)", "A chapter title only", "Missing (no-such-id)"]

    passages = asyncio.run(records.excerpts_for(cited))

    assert list(passages) == ["fr-add-01"]
    assert passages["fr-add-01"].startswith("When two fractions have the same denominator")
    assert reference_record_id("Adding fractions (fr-add-01)") == "fr-add-01"


def test_a_line_that_is_not_a_record_names_its_line(tmp_path: Path) -> None:
    bad = tmp_path / "textbook.jsonl"
    bad.write_text('{"record_id": "a"}\n{"title": "no id"}\n', encoding="utf-8")

    with pytest.raises(SourceError, match="textbook.jsonl:2"):
        TextbookFile(bad)
