"""Comparing the engine's loops on judged runs: what is judged, what is paired, and the test."""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from experiments.lesson_note_engine.compare_harnesses import (
    against,
    engine_marks,
    finishing,
    sign_test,
)
from experiments.lesson_note_engine.judging import comparable

LABELS = {"A": "engine", "B": "current", "C": "teacher"}


def _run(folder: Path, *, engine_notes: dict[str, str], engine_score: int, failure: str | None):
    """One lesson of two steps, judged by one judge who gave the engine ``engine_score``."""
    folder.mkdir(parents=True)
    steps = [
        {"step_id": step, "title": step, "kind": "core", "objective": "o", "activities": []}
        for step in ("s1", "s2")
    ]
    notes = {
        "engine": engine_notes,
        "current": {"s1": "c1", "s2": "c2"},
        "teacher": {"s1": "t1", "s2": "t2"},
    }
    made = {
        "rounds": 4,
        "calls": 30,
        "prompt_tokens": 200_000,
        "completion_tokens": 40_000,
        "seconds": 300.0,
        "failure": failure,
    }
    lesson = {
        "plan_version_id": "LPV-1",
        "context": {"subject": "Maths", "grade": "JSS1", "topic": "t"},
        "steps": steps,
        "notes": notes,
        "engine_run": made,
    }
    (folder / "LPV-1.json").write_text(json.dumps(lesson))
    judged = comparable(folder)
    (folder / "judging").mkdir()
    (folder / "judging-keys.json").write_text(
        json.dumps({"1": {str(n): LABELS for n in range(1, len(judged) + 1)}})
    )
    marks = {"correctness": engine_score, "sequence": engine_score}
    verdict = {
        "items": [
            {
                "item": n,
                "scores": {"A": marks, "B": {"correctness": 3}, "C": {"correctness": 4}},
                "ranking": ["C", "A", "B"],
            }
            for n in range(1, len(judged) + 1)
        ]
    }
    (folder / "judging" / "verdict-1.json").write_text(json.dumps(verdict))


def test_a_draft_that_could_not_be_finished_has_no_note_to_judge(tmp_path: Path) -> None:
    _run(tmp_path / "failed", engine_notes={"s1": "", "s2": ""}, engine_score=5, failure="stopped")

    assert comparable(tmp_path / "failed") == []


def test_an_engine_note_is_marked_by_the_mean_of_its_criteria_and_its_place(
    tmp_path: Path,
) -> None:
    _run(tmp_path / "run", engine_notes={"s1": "e1", "s2": "e2"}, engine_score=5, failure=None)

    marks = engine_marks(tmp_path / "run")

    assert {key: (m.score, m.rank) for key, m in marks.items()} == {
        ("1", "LPV-1", "s1"): (5.0, 2),
        ("1", "LPV-1", "s2"): (5.0, 2),
    }


def test_two_runs_are_paired_on_the_steps_both_have(tmp_path: Path) -> None:
    _run(tmp_path / "control", engine_notes={"s1": "e1", "s2": "e2"}, engine_score=3, failure=None)
    _run(tmp_path / "other", engine_notes={"s1": "e1", "s2": ""}, engine_score=5, failure=None)

    control, other = engine_marks(tmp_path / "control"), engine_marks(tmp_path / "other")

    assert against(control, other) == (1, 0, 0)


def test_what_finishing_took_is_added_up_with_its_cost(tmp_path: Path) -> None:
    _run(tmp_path / "run", engine_notes={"s1": "e1", "s2": "e2"}, engine_score=4, failure="x")

    made = finishing(tmp_path / "run")

    assert (made.lessons, made.failed, made.rounds, made.calls) == (1, 1, 4, 30)
    assert made.cost == pytest.approx(200_000 * 0.15e-6 + 40_000 * 0.60e-6)


@pytest.mark.parametrize(
    ("higher", "lower", "p"),
    [(0, 0, 1.0), (3, 3, 1.0), (8, 0, 2 / 256), (7, 1, 18 / 256), (1, 4, 12 / 32)],
)
def test_the_sign_test_is_exact_and_two_sided(higher: int, lower: int, p: float) -> None:
    assert sign_test(higher, lower) == pytest.approx(p)
