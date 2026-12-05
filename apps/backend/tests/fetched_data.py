"""Tests that read data the repository fetches from the Hub instead of committing."""

from __future__ import annotations

from pathlib import Path

import pytest

EXPERIMENTS = Path(__file__).resolve().parents[1] / "experiments"
FETCHED = (
    EXPERIMENTS / "h1_condition_eval/lessons/t2-w09.xml",
    EXPERIMENTS / "h1_condition_eval/eval_set.json",
    EXPERIMENTS / "h1_condition_eval/selection_set.json",
    EXPERIMENTS / "p1_prompt_eval/eval_set.json",
    EXPERIMENTS / "human_rating/mapping/h1.xlsx",
    EXPERIMENTS / "human_rating/mapping/h2.xlsx",
    EXPERIMENTS / "h1_condition_eval/runs/c0c3-prism-objective/run.json",
    EXPERIMENTS / "h2_personalisation_eval/runs/h2-deepseek-clean/run.json",
)
FETCH = "PYTHONPATH=. uv run python scripts/seeds/fetch_datasets.py --experiments"
REASON = (
    f"the lesson plans, eval sets, allocation workbooks and study runs are not fetched; run {FETCH}"
)

#: Marks one test that reads fetched data.
requires_fetched_inputs = pytest.mark.skipif(
    not all(path.is_file() for path in FETCHED), reason=REASON
)


def skip_module_without_fetched_inputs() -> None:
    """Skip the calling module when it reads fetched data at import or in every test."""
    if not all(path.is_file() for path in FETCHED):
        pytest.skip(REASON, allow_module_level=True)
