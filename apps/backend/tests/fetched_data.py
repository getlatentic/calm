"""Tests that read data the repository fetches from the Hub instead of committing."""

from __future__ import annotations

from pathlib import Path

import pytest

LESSONS = Path(__file__).resolve().parents[1] / "experiments/h1_condition_eval/lessons"
FETCH = (
    "PYTHONPATH=. uv run python scripts/fetch_datasets.py "
    "--lock dataset/experiment-datasets.lock.json"
)


def skip_module_without_lesson_plans() -> None:
    """Skip the calling module when the lesson-plans dataset has not been fetched."""
    if not any(LESSONS.glob("*.xml")):
        pytest.skip(f"the lesson plans are not fetched; run {FETCH}", allow_module_level=True)
