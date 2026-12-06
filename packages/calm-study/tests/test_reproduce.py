"""A reported run, run again from its own record, and refused when today's code differs."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from calm.revision_note.domain.pipeline import ReviewPackPipeline
from fetched_data import requires_fetched_inputs

# Imported now, from the real folder: its paths are fixed from the current folder on import,
# and the tests below run in a temporary one.
import calm_study.h1_condition_eval.fingerprints  # noqa: F401
from calm_study import reproduce
from calm_study.reproduce import ReportedRun, reproduction_argv

H1_RUN = "an-h1-run"
H2_RUN = "an-h2-run"
ARM = {
    "model": "openai/deepseek-v4-flash",
    "generator": "compose-v2",
    "repair": "rewrite",
    "signatures": "leveled",
    "note_source": "clean",
    "figures": "source",
    "context_variant": "v7-full",
}
DIGESTS = {"compose.tools": "aaa", "critique.instructions": "bbb"}


def _h1_case(lesson: str, condition: str, repeat: int) -> dict[str, object]:
    return {"lesson": lesson, "condition": condition, "repeat": repeat}


@pytest.fixture
def study(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> Path:
    """A folder holding one H1 and one H2 run, each registered as reported."""
    monkeypatch.chdir(tmp_path)
    h1 = tmp_path / "research/h1_condition_eval/runs" / H1_RUN
    h1.mkdir(parents=True)
    cases = [
        _h1_case(lesson, condition, repeat)
        for repeat in (1, 2, 3)
        for lesson in ("t2-w09", "t3-w05")
        for condition in ("C1", "C0")
    ]
    (h1 / "run.json").write_text(json.dumps({"label": H1_RUN, "arm": ARM, "cases": cases}))
    (h1 / "fingerprint.json").write_text(json.dumps({"label": H1_RUN, "inputs": DIGESTS}))
    h2 = tmp_path / "research/h2_personalisation_eval/runs" / H2_RUN
    h2.mkdir(parents=True)
    (h2 / "run.json").write_text(
        json.dumps(
            {
                "label": H2_RUN,
                "model": "openai/deepseek-v4-flash",
                "base": {"run": H1_RUN, "condition": "C3", "repeat": 1},
                "cases": [{"lesson": "t3-w02"}, {"lesson": "t3-w02"}, {"lesson": "t3-w05"}],
            }
        )
    )
    monkeypatch.setattr(
        reproduce,
        "REPORTED_RUNS",
        {
            H1_RUN: ReportedRun("h1", ReviewPackPipeline.V2026_08_25),
            H2_RUN: ReportedRun("h2", ReviewPackPipeline.V2026_09_02),
        },
    )
    return tmp_path


@pytest.fixture
def todays_digests(monkeypatch: pytest.MonkeyPatch) -> dict[str, str]:
    """The digests today's code gives; a test edits them to make an input differ."""
    today = dict(DIGESTS)
    monkeypatch.setattr(
        "calm_study.h1_condition_eval.fingerprints.material_digests",
        lambda *args, **kwargs: today,
    )
    return today


def test_h1_runs_with_the_recorded_settings_and_its_pipeline(
    study: Path, todays_digests: dict[str, str]
) -> None:
    argv = reproduction_argv("h1", H1_RUN, [])

    assert argv == [
        "--model", "openai/deepseek-v4-flash",
        "--generator", "compose-v2",
        "--repair", "rewrite",
        "--signatures", "leveled",
        "--note-source", "clean",
        "--figures", "source",
        "--context-variant", "v7-full",
        "--pipeline", "2026-08-25",
        "--repeats", "3",
        "--lessons", "t2-w09", "t3-w05",
        "--conditions", "C0", "C1",
        "--label", f"{H1_RUN}-repro",
    ]  # fmt: skip


def test_selection_options_narrow_the_rerun_and_name_it(
    study: Path, todays_digests: dict[str, str]
) -> None:
    argv = reproduction_argv("h1", H1_RUN, ["--lessons", "t3-w05", "--label", "mine"])

    assert argv[-4:] == ["--lessons", "t3-w05", "--label", "mine"]
    assert f"{H1_RUN}-repro" not in argv


def test_h1_refuses_to_start_while_a_fingerprinted_input_differs(
    study: Path, todays_digests: dict[str, str]
) -> None:
    todays_digests["critique.instructions"] = "changed"

    with pytest.raises(ValueError, match="different inputs: critique.instructions"):
        reproduction_argv("h1", H1_RUN, [])


def test_h2_runs_with_the_recorded_model_base_and_its_pipeline(study: Path) -> None:
    assert reproduction_argv("h2", H2_RUN, ["--concurrency", "2"]) == [
        "--model", "openai/deepseek-v4-flash",
        "--base-run", H1_RUN,
        "--pipeline", "2026-09-02",
        "--lessons", "t3-w02", "t3-w05",
        "--label", f"{H2_RUN}-repro",
        "--concurrency", "2",
    ]  # fmt: skip


def test_h2_refuses_a_base_the_runner_cannot_personalise(study: Path) -> None:
    record = study / "research/h2_personalisation_eval/runs" / H2_RUN / "run.json"
    saved = json.loads(record.read_text())
    saved["base"]["repeat"] = 2
    record.write_text(json.dumps(saved))

    with pytest.raises(ValueError, match="C3 draw 2"):
        reproduction_argv("h2", H2_RUN, [])


@pytest.mark.parametrize(
    ("hypothesis", "label", "options", "message"),
    [
        ("h1", "not-reported", [], "not a reported run"),
        ("h1", H2_RUN, [], "is a h2 run"),
        ("h1", H1_RUN, ["--model", "openai/gpt-4o"], "--model would change"),
        ("h2", H2_RUN, ["--pipeline=2026-08-25"], "--pipeline would change"),
    ],
)
def test_a_reproduction_that_would_not_be_one_is_refused(
    study: Path, hypothesis: str, label: str, options: list[str], message: str
) -> None:
    with pytest.raises(ValueError, match=message):
        reproduction_argv(hypothesis, label, options)


def test_a_run_not_fetched_names_the_fetch(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.chdir(tmp_path)

    with pytest.raises(ValueError, match="fetch_datasets.py --experiments"):
        reproduction_argv("h2", "h2-deepseek-clean", [])


@requires_fetched_inputs
def test_todays_code_sends_the_reported_h1_run_its_own_inputs() -> None:
    argv = reproduction_argv("h1", "c0c3-prism-objective", [])

    assert argv[argv.index("--pipeline") + 1] == "2026-08-25"
