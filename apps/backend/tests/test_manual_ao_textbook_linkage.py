from __future__ import annotations

import json
from pathlib import Path

from app.domains.expert_content.application import (
    build_manual_ao_textbook_linkage_prompt,
    flatten_atomic_objectives,
    load_reduced_subtopic_textbook_records,
    load_subtopic_atomic_objective_source,
    validate_manual_linkage_row,
)

REPO_ROOT = Path(__file__).resolve().parents[2].parent
ATOMIC_OBJECTIVES_PATH = (
    REPO_ROOT
    / "dataset"
    / "processed"
    / "curriculum"
    / "manual_authoring"
    / "jss1-math_atomic_objectives_all_topics.jsonl"
)
TEXTBOOK_RECORDS_PATH = (
    REPO_ROOT / "dataset" / "processed" / "textbook" / "jsonl" / "linked" / "records.jsonl"
)
PROMPT_TEMPLATE_PATH = (
    REPO_ROOT / "docs" / "version-latest" / "manual_ao_textbook_linkage_prompt.md"
)
PILOT_ROW_PATH = (
    REPO_ROOT
    / "dataset"
    / "processed"
    / "ao_textbook_linkage"
    / "manual"
    / "jss1-math-fractions-conversion-of-fractions-to-decimals-and-vice-versa.json"
)
PILOT_SUBTOPIC_ID = "jss1-math-fractions-conversion-of-fractions-to-decimals-and-vice-versa"


def test_manual_linkage_extracts_pilot_inputs() -> None:
    atomic_source = load_subtopic_atomic_objective_source(
        ATOMIC_OBJECTIVES_PATH,
        PILOT_SUBTOPIC_ID,
    )
    atomic_objectives = flatten_atomic_objectives(atomic_source)
    textbook_records = load_reduced_subtopic_textbook_records(
        TEXTBOOK_RECORDS_PATH,
        PILOT_SUBTOPIC_ID,
    )

    assert atomic_source["subtopic_id"] == PILOT_SUBTOPIC_ID
    assert [item["ao_id"] for item in atomic_objectives] == [
        "fractions-to-decimals-ao-convert-fractions-to-decimals",
        "fractions-to-decimals-ao-convert-decimals-to-fractions",
    ]
    assert len(textbook_records) == 32
    assert textbook_records[0]["record_id"] == "ch01-b013"
    assert textbook_records[-1]["record_id"] == "ch04-b058"


def test_manual_linkage_prompt_uses_reduced_payload_and_corrected_role_name() -> None:
    atomic_source = load_subtopic_atomic_objective_source(
        ATOMIC_OBJECTIVES_PATH,
        PILOT_SUBTOPIC_ID,
    )
    textbook_records = load_reduced_subtopic_textbook_records(
        TEXTBOOK_RECORDS_PATH,
        PILOT_SUBTOPIC_ID,
    )
    prompt = build_manual_ao_textbook_linkage_prompt(
        template_text=PROMPT_TEMPLATE_PATH.read_text(encoding="utf-8"),
        atomic_objective_source=atomic_source,
        textbook_records=textbook_records[:1],
    )

    assert "{{ATOMIC_OBJECTIVES}}" not in prompt
    assert "{{TEXTBOOK_RECORDS}}" not in prompt
    assert '"record_id": "ch01-b013"' in prompt
    assert '"raw_html"' not in prompt
    assert "worked_example" in prompt
    assert "modeling" not in prompt


def test_manual_linkage_validator_accepts_checked_in_pilot_row() -> None:
    atomic_source = load_subtopic_atomic_objective_source(
        ATOMIC_OBJECTIVES_PATH,
        PILOT_SUBTOPIC_ID,
    )
    textbook_records = load_reduced_subtopic_textbook_records(
        TEXTBOOK_RECORDS_PATH,
        PILOT_SUBTOPIC_ID,
    )
    pilot_row = json.loads(PILOT_ROW_PATH.read_text(encoding="utf-8"))

    report = validate_manual_linkage_row(
        row_payload=pilot_row,
        atomic_objective_source=atomic_source,
        textbook_records=textbook_records,
    )

    assert report.valid is True
    assert report.errors == []
    assert report.total_source_records == 32
    assert report.shared_foundation_count == 12
    assert report.excluded_record_count == 6
    assert report.review_record_count == 0


def test_manual_linkage_validator_rejects_missing_record_accounting() -> None:
    atomic_source = load_subtopic_atomic_objective_source(
        ATOMIC_OBJECTIVES_PATH,
        PILOT_SUBTOPIC_ID,
    )
    textbook_records = load_reduced_subtopic_textbook_records(
        TEXTBOOK_RECORDS_PATH,
        PILOT_SUBTOPIC_ID,
    )
    pilot_row = json.loads(PILOT_ROW_PATH.read_text(encoding="utf-8"))
    pilot_row["excluded_records"] = pilot_row["excluded_records"][1:]

    report = validate_manual_linkage_row(
        row_payload=pilot_row,
        atomic_objective_source=atomic_source,
        textbook_records=textbook_records,
    )

    assert report.valid is False
    assert any("source records not accounted for" in error for error in report.errors)
