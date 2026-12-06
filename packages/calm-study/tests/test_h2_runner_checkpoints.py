"""A learner's work reaches disk when it is made, and is never redone or mixed.

Nothing used to be written until all 26 learners were finished, so a run stopped at
eleven lost eleven learners of paid calls. These pin the three properties that fixes:
saved on completion, reused on resume, and refused when the checkpoint belongs to a
different arm.
"""

from __future__ import annotations

import json

import pytest
from calm.revision_note.domain.pipeline import ReviewPackPipeline

from calm_study.h2_personalisation_eval.runner import (
    BASE_CONDITION,
    BASE_REPEAT,
    BASE_RUN,
    Arm,
    BasePacks,
    _checkpoint,
    _resume,
    _save,
)

MODEL = "openai/deepseek-v4-flash"
BASE = BasePacks()
ARM = Arm(model=MODEL, base=BASE)
ROWS = [{"condition": "P0", "student": "student-01"}, {"condition": "P1", "student": "student-01"}]


@pytest.fixture
def path(tmp_path, monkeypatch):
    monkeypatch.setattr("calm_study.h2_personalisation_eval.runner.RUNS", tmp_path)
    return _checkpoint("a-run", "t3-w05", "student-01")


def test_a_saved_learner_comes_back_unchanged(path) -> None:
    _save(path, ARM, ROWS)
    assert _resume(path, ARM) == ROWS


def test_a_learner_never_generated_is_not_resumed(path) -> None:
    assert _resume(path, ARM) is None


def test_the_file_is_named_for_its_learner(path) -> None:
    assert path.name == "t3-w05.student-01.json"


def test_a_checkpoint_from_another_model_is_refused(path) -> None:
    _save(path, Arm(model="openai/openai.gpt-oss-120b", base=BASE), ROWS)
    with pytest.raises(SystemExit, match="different arm"):
        _resume(path, ARM)


def test_a_checkpoint_from_another_base_pack_is_refused(path) -> None:
    _save(path, ARM, ROWS)
    saved = json.loads(path.read_text())
    saved["base"] = {"run": "some-older-run", "condition": BASE_CONDITION, "repeat": BASE_REPEAT}
    path.write_text(json.dumps(saved))
    with pytest.raises(SystemExit, match="different arm"):
        _resume(path, ARM)


def test_the_current_base_is_what_a_fresh_save_records(path) -> None:
    _save(path, ARM, ROWS)
    assert json.loads(path.read_text())["base"] == {
        "run": BASE_RUN,
        "condition": BASE_CONDITION,
        "repeat": BASE_REPEAT,
    }


def test_a_save_leaves_no_partial_file_behind(path) -> None:
    _save(path, ARM, ROWS)
    assert [p.name for p in path.parent.iterdir()] == [path.name]


def test_a_second_save_replaces_the_first(path) -> None:
    _save(path, ARM, ROWS)
    redrawn = [{"condition": "P1", "student": "student-01", "redrawn": True}]
    _save(path, ARM, redrawn)
    assert _resume(path, ARM) == redrawn


def test_a_checkpoint_from_another_pipeline_is_refused(path) -> None:
    _save(path, Arm(model=MODEL, base=BASE, pipeline=ReviewPackPipeline.V2026_08_25), ROWS)
    with pytest.raises(SystemExit, match="different arm"):
        _resume(path, Arm(model=MODEL, base=BASE, pipeline=ReviewPackPipeline.V2026_09_02))
