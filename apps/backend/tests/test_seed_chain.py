"""The seed chain fetches the corpus first, and every step is a script that exists."""

from __future__ import annotations

from pathlib import Path

from scripts.seeds.seed_all import BACKEND_DIR, SEED_STEPS, steps


def test_the_corpus_is_fetched_before_any_step_that_reads_it() -> None:
    reading = [step for step in SEED_STEPS if step.startswith("seed_jss1") or "textbook" in step]

    assert SEED_STEPS[0] == "fetch_datasets"
    assert all(SEED_STEPS.index(step) > 0 for step in reading) and reading


def test_every_step_of_the_chain_is_a_script() -> None:
    missing = [
        step
        for step in SEED_STEPS
        if not (Path(BACKEND_DIR) / "scripts" / "seeds" / f"{step}.py").is_file()
    ]

    assert missing == []


def test_the_study_is_fetched_and_imported_only_with_experiments() -> None:
    plain = steps(experiments=False, dev_codes=False)
    full = steps(experiments=True, dev_codes=False)

    assert ["fetch_datasets"] in plain and ["seed_msc_study"] not in plain
    assert full[0] == ["fetch_datasets", "--experiments"] and ["seed_msc_study"] in full


def test_fixed_access_codes_are_seeded_only_with_dev_codes() -> None:
    deployed = steps(experiments=True, dev_codes=False)
    local = steps(experiments=False, dev_codes=True)

    assert ["seed_minimal_users"] not in deployed and ["seed_jss1_curriculum"] in deployed
    assert ["seed_minimal_users"] in local
    assert ["seed_jss1_curriculum", "--dev-codes"] in local
