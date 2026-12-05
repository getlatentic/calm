"""Tests that read data the repository fetches from the Hub instead of committing."""

from __future__ import annotations

import pytest

from calm_study.paths import study_dir

FETCHED = tuple(
    study_dir() / path
    for path in (
        "h1_condition_eval/lessons/t2-w09.xml",
        "h1_condition_eval/eval_set.json",
        "h1_condition_eval/selection_set.json",
        "p1_prompt_eval/eval_set.json",
        "human_rating/mapping/h1.xlsx",
        "human_rating/mapping/h2.xlsx",
        "h1_condition_eval/runs/c0c3-prism-objective/run.json",
        "h2_personalisation_eval/runs/h2-deepseek-clean/run.json",
    )
)
FETCH = "PYTHONPATH=. uv run python scripts/seeds/fetch_datasets.py --experiments"
REASON = (
    f"the lesson plans, eval sets, allocation workbooks and study runs are not fetched under "
    f"{study_dir()}; run {FETCH} in apps/backend"
)

#: Marks one test that reads fetched data.
requires_fetched_inputs = pytest.mark.skipif(
    not all(path.is_file() for path in FETCHED), reason=REASON
)
