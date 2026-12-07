"""A harness input kept in the private working records stops the harness with where it is held."""

from __future__ import annotations

from pathlib import Path

import pytest

from calm_study.working_records import WORKING_RECORDS, working_input


def test_a_missing_input_names_the_dataset_and_the_file_to_copy_back(tmp_path: Path) -> None:
    missing = tmp_path / "reported_results.csv"

    with pytest.raises(SystemExit, match=WORKING_RECORDS) as stopped:
        working_input(missing, "ratings/reported_results.csv")

    assert "ratings/reported_results.csv" in str(stopped.value)


def test_an_input_copied_back_is_returned(tmp_path: Path) -> None:
    present = tmp_path / "eval_set.json"
    present.write_text("{}", encoding="utf-8")

    assert working_input(present, "ratings/reported_results.csv") == present
