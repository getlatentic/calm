"""One lesson goes from files to its plan, its class materials and each learner's note.

The model is a recording of a real one (``lesson/recorded_calls.json``), so every prompt and
parser the programs use runs as it would. A changed prompt has no recorded answer and fails;
record again with ``CALM_RECORD=<model id>`` and ``CALM_RECORD_ARGS=<LiteLLM arguments as
JSON>``, which calls that model and spends on it.
"""

from __future__ import annotations

import json
import os
from pathlib import Path

import dspy
import pytest
from calm.cli import main
from calm.json_types import JsonObject

from calm_dspy.cli import models as command_models
from calm_dspy.models.replay import Cassette, ReplayLM

LESSON = Path(__file__).parent / "lesson"
CASSETTE = LESSON / "recorded_calls.json"


@pytest.fixture
def recorded(monkeypatch: pytest.MonkeyPatch) -> Cassette:
    record = os.environ.get("CALM_RECORD")
    if not record and not CASSETTE.exists():
        pytest.fail(f"{CASSETTE.name} is missing; record it as this module's docstring says")
    cassette = Cassette(CASSETTE, recording=bool(record))
    model = ReplayLM(_live(record) if record else dspy.LM("recorded"), cassette)
    monkeypatch.setattr(command_models.dspy, "LM", lambda name: model)
    return cassette


def _live(record: str) -> dspy.LM:
    """The model to record, with any LiteLLM arguments ``CALM_RECORD_ARGS`` gives as JSON.

    It is recorded in the environment the test replays in: DSPy renders and parses fields
    through pydantic, so a recording from another environment need not replay.
    """
    arguments = json.loads(os.environ.get("CALM_RECORD_ARGS") or "{}")
    return dspy.LM(record, cache=False, **arguments)


def _read(path: Path) -> JsonObject:
    value = json.loads(path.read_text(encoding="utf-8"))
    assert isinstance(value, dict)
    return value


def test_a_lesson_goes_from_files_to_its_plan_class_materials_and_learner_notes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch, recorded: Cassette
) -> None:
    monkeypatch.chdir(tmp_path)
    plan_file, materials = tmp_path / "plan.json", tmp_path / "materials"
    textbook = ["--textbook", str(LESSON / "textbook.jsonl"), "--model", "recorded"]

    planned = main(
        ["plan", "--lesson", str(LESSON / "lesson.json"),
         "--curriculum", str(LESSON / "curriculum.json"), *textbook,
         "--grounding", "curriculum_only", "--out", str(plan_file)]
    )  # fmt: skip
    written = main(["materials", str(plan_file), *textbook, "--out", str(materials)])
    adapted = main(
        ["notes", str(plan_file), str(materials), "--class-test", str(LESSON / "class-test.json"),
         "--answers", str(LESSON / "answers.csv"), *textbook, "--out", str(tmp_path / "notes")]
    )  # fmt: skip

    assert (planned, written, adapted) == (0, 0, 0)
    plan = _read(plan_file)
    objectives = plan["lesson_plan_objectives"]
    assert isinstance(objectives, list)
    assert {o["curriculum_objective_id"] for o in objectives} == {"cur_obj01", "cur_obj02"}  # type: ignore[index]
    steps = plan["steps"]
    assert isinstance(steps, list) and steps
    note = _read(materials / "lesson-note.json")
    noted = {section["step_id"] for section in note["sections"]}  # type: ignore[index, union-attr]
    assert noted == {step["step_id"] for step in steps}  # type: ignore[index]
    assert all(section["body"].strip() for section in note["sections"])  # type: ignore[index, union-attr]
    revision_note = _read(materials / "revision-note.json")
    sections = revision_note["sections"]
    assert isinstance(sections, list) and sections
    validation = revision_note["validation"]
    assert isinstance(validation, dict) and validation["passed"] is True
    notes = tmp_path / "notes"
    learners = {name: _read(notes / f"{name}.json") for name in ("learner-a", "learner-b")}
    assert all(note["sections"] for note in learners.values())
    assert learners["learner-a"]["bands"] != learners["learner-b"]["bands"]
    assert recorded.size > 0
    assert recorded.missed == 0
