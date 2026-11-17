"""A harness input kept in the private working records stops the harness with where it is held."""

from __future__ import annotations

from pathlib import Path

import pytest

from experiments.working_records import WORKING_RECORDS, working_input


def test_a_missing_input_names_the_dataset_and_the_file_to_copy_back(tmp_path: Path) -> None:
    missing = tmp_path / "frozen_set.json"

    with pytest.raises(SystemExit, match=WORKING_RECORDS) as stopped:
        working_input(missing, "inputs/lesson_note_engine/frozen_set.json")

    assert "inputs/lesson_note_engine/frozen_set.json" in str(stopped.value)


def test_an_input_copied_back_is_returned(tmp_path: Path) -> None:
    present = tmp_path / "eval_set.json"
    present.write_text("{}")

    assert working_input(present, "inputs/strategy_bakeoff/eval_set.json") == present
