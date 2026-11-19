"""``calm write`` makes a lesson's slides from files, with the shipped slide-deck plugin.

The engine fills the draft through the core's MCP tools, the second reader checks each part, and
the plugin's check and cover come from the installed materials' server, all in this process. The
model is a recording of deepseek-v4-flash (``write/recorded_calls.json``), so every prompt and
parser runs; a changed prompt has no recorded answer and fails. To record again, which calls
DeepSeek and spends on it, from this package's folder:

    CALM_RECORD=1 DEEPSEEK_API_KEY=... uv run pytest tests/test_write_from_files.py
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

LESSON = Path(__file__).parent / "write"
CASSETTE = LESSON / "recorded_calls.json"
RECORDING = os.environ.get("CALM_RECORD") == "1"


@pytest.fixture
def recorded(monkeypatch: pytest.MonkeyPatch) -> Cassette:
    if not RECORDING and not CASSETTE.exists():
        pytest.fail(f"{CASSETTE.name} is missing; record it as this module's docstring says")
    if not RECORDING:
        monkeypatch.setenv("DEEPSEEK_API_KEY", "test-key-not-a-real-one")
    cassette = Cassette(CASSETTE, recording=RECORDING)
    build = command_models.lm_for

    def replaying(model: str, role: str = "generator", **kwargs: object) -> dspy.LM:
        return ReplayLM(build(model, role, **kwargs), cassette)  # type: ignore[arg-type]

    monkeypatch.setattr(command_models, "lm_for", replaying)
    return cassette


def _read(path: Path) -> JsonObject:
    value = json.loads(path.read_text(encoding="utf-8"))
    assert isinstance(value, dict)
    return value


def test_a_lessons_slides_are_written_from_its_plan_and_note(
    tmp_path: Path, recorded: Cassette
) -> None:
    out = tmp_path / "slides.json"

    status = main(
        ["write", "slide-deck", str(LESSON / "plan.json"),
         "--note", str(LESSON / "lesson-note.json"),
         "--model", "deepseek-v4-flash", "--out", str(out)]
    )  # fmt: skip

    assert status == 0
    written = _read(out)
    content = written["content"]
    assert isinstance(content, dict)
    plan = _read(LESSON / "plan.json")
    steps = [step["step_id"] for step in plan["steps"]]  # type: ignore[index, union-attr]
    sections = content["sections"]
    assert isinstance(sections, list)
    assert [section["unit_id"] for section in sections] == steps  # type: ignore[index]
    assert all(section["part"]["slides"] for section in sections)  # type: ignore[index]
    assert content.get("cover"), "the plugin's cover was not added"
    assert written["not_run"] == []
    assert recorded.size > 0
    assert recorded.missed == 0
