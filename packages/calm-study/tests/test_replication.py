"""One lesson goes through the H1 and the H2 harness, from files, on a recorded model.

Each harness runs as a researcher runs it: its command, started in a folder that holds its
inputs (``replication/``: an invented lesson, its cleaned notes and two learners' marked
classwork). H2 personalises the C3 packs the H1 run wrote. The model is a recording of
deepseek-v4-flash (``replication/h1_calls.json``, ``replication/h2_calls.json``), so
every prompt and parser runs; a changed prompt has no recorded answer and fails.

To record again, which calls DeepSeek and spends on it, from this package's folder:

    CALM_RECORD=1 DEEPSEEK_API_KEY=... uv run pytest tests/test_replication.py

``CALM_RECORD=h2_calls.json`` records that cassette alone and replays the other.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

import pytest

FIXTURE = Path(__file__).parent / "replication"
LAUNCHER = FIXTURE / "replaying.py"
MODEL = "openai/deepseek-v4-flash"
LESSON = "fixture-w01"
CONDITIONS = ["C0", "C1", "C2", "C3"]
OBJECTIVES = {"lo-fx01-01", "lo-fx01-02"}


@pytest.fixture(scope="module")
def study(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """The folder a run starts in, with the fixture's inputs and a thesis-folder setting."""
    folder = tmp_path_factory.mktemp("study")
    shutil.copytree(FIXTURE / "research", folder / "research")
    shutil.copytree(FIXTURE / "thesis", folder / "thesis")
    setting = folder / "home" / ".config" / "lpcg" / "thesis-folder"
    setting.parent.mkdir(parents=True)
    setting.write_text(str(folder / "thesis") + "\n", encoding="utf-8")
    return folder


def _recording(cassette: str) -> bool:
    return os.environ.get("CALM_RECORD") in ("1", cassette)


def _environment(study: Path, cassette: str) -> dict[str, str]:
    home = str(study / "home")
    env = {**os.environ, "HOME": home, "USERPROFILE": home}  # Windows reads USERPROFILE
    if not _recording(cassette):
        env["DEEPSEEK_API_KEY"] = "test-key-not-a-real-one"
    return env


def _run(study: Path, cassette: str, module: str, *arguments: str) -> None:
    """Run *module* in *study* on *cassette*; a failure shows what the harness printed."""
    recording = _recording(cassette)
    if not recording and not (FIXTURE / cassette).exists():
        pytest.fail(f"{cassette} is missing; record it as this module's docstring says")
    done = subprocess.run(
        [sys.executable, str(LAUNCHER), str(FIXTURE / cassette), module, *arguments],
        cwd=study,
        env=_environment(study, cassette),
        capture_output=True,
        text=True,
        encoding="utf-8",
        errors="replace",
        timeout=3600 if recording else 600,
        check=False,
    )
    print(done.stdout)
    assert done.returncode == 0, f"{module} exited {done.returncode}\n{done.stdout}\n{done.stderr}"
    assert "DREW A DUD" not in done.stdout, done.stdout


def _only_run(runs: Path) -> dict[str, Any]:
    [folder] = [path for path in runs.iterdir() if path.is_dir()]
    record: dict[str, Any] = json.loads((folder / "run.json").read_text(encoding="utf-8"))
    return record


@pytest.fixture(scope="module")
def h1(study: Path) -> dict[str, Any]:
    _run(
        study,
        "h1_calls.json",
        "calm_study.h1_condition_eval.runner",
        *("--label", "replication", "--lessons", LESSON, "--model", MODEL),
    )
    return _only_run(study / "research" / "h1_condition_eval" / "runs")


def test_h1_writes_a_revision_note_per_condition_for_each_objective(h1: dict[str, Any]) -> None:
    cases = {case["condition"]: case for case in h1["cases"]}

    assert sorted(cases) == CONDITIONS
    for code, case in cases.items():
        taught = {section["lesson_objective_id"] for section in case["sections_json"]}
        assert taught == OBJECTIVES, code
        assert all(section["blocks"] for section in case["sections_json"]), code
    assert h1["arm"]["generator"] == "compose-v2"
    assert h1["arm"]["harness"]["loop"] == "ReActV2"


def test_h2_personalises_the_c3_note_for_each_learner(study: Path, h1: dict[str, Any]) -> None:
    _run(
        study,
        "h2_calls.json",
        "calm_study.h2_personalisation_eval.runner",
        *("--label", "replication", "--lessons", LESSON, "--model", MODEL),
        *("--base-run", h1["label"]),
    )
    h2 = _only_run(study / "research" / "h2_personalisation_eval" / "runs")
    rows = {(row["student"], row["condition"]): row for row in h2["cases"]}
    base = next(case for case in h1["cases"] if case["condition"] == "C3")["sections_json"]

    assert sorted(rows) == [
        (learner, condition) for learner in ("learner-a", "learner-b") for condition in ("P0", "P1")
    ]
    for learner in ("learner-a", "learner-b"):
        assert rows[learner, "P0"]["sections"] == base
        assert rows[learner, "P1"]["personalisation"]
    bands = {
        learner: {
            objective: state["mastery_band"]
            for objective, state in rows[learner, "P1"]["learner_states"].items()
        }
        for learner in ("learner-a", "learner-b")
    }
    assert bands == {
        "learner-a": {"lo-fx01-01": "remediate", "lo-fx01-02": "extend"},
        "learner-b": {"lo-fx01-01": "extend", "lo-fx01-02": "reinforce"},
    }
    assert rows["learner-a", "P1"]["sections"] != rows["learner-b", "P1"]["sections"]
