"""A condition's workspace holds exactly what it may read, so nothing gates it.

An evidence-less condition must not merely be refused the note — it must not
have one on disk. Otherwise ``--generator agentic-file --conditions C1`` turns
C1 into C2 while still labelling, fingerprinting and rating cleanly.
"""

from __future__ import annotations

from pathlib import Path

import pytest

from app.domains.experiments.domain.types import ConditionCode
from app.domains.experiments.study_pack.agentic_generation import (
    file_tools,
    materialize_workspace,
    reading_tools,
)
from app.domains.experiments.study_pack.profiles import H1_CONDITION_PROFILES
from app.domains.experiments.study_pack.requests import StudyPackGenerationUnit
from experiments.h1_condition_eval.runner import GENERATOR_ARMS, _notes_per_lesson, _notes_per_step

_NOTE = "A cylinder has two circular faces and one curved surface."
_CASE = {
    "lesson": "t3-w05",
    "plan": {"steps": [{"step_id": "t3-w05-s1", "title": "Cylinders", "note": _NOTE}]},
}


@pytest.mark.parametrize("notes", [_notes_per_step, _notes_per_lesson])
@pytest.mark.parametrize("code", [ConditionCode.C0, ConditionCode.C1])
def test_evidence_less_conditions_materialize_nothing(notes, code: ConditionCode) -> None:  # noqa: ANN001
    assert H1_CONDITION_PROFILES[code].retrieval.enabled is False
    assert notes(H1_CONDITION_PROFILES[code], _CASE) == {}


@pytest.mark.parametrize("code", [ConditionCode.C2, ConditionCode.C3])
def test_grounded_conditions_materialize_their_notes(code: ConditionCode) -> None:
    profile = H1_CONDITION_PROFILES[code]
    assert _notes_per_step(profile, _CASE) == {"t3-w05-s1": _NOTE}
    assert _NOTE in _notes_per_lesson(profile, _CASE)["t3-w05"]


@pytest.mark.parametrize("code", [ConditionCode.C0, ConditionCode.C1])
def test_an_evidence_less_workspace_has_nothing_to_open(
    code: ConditionCode, tmp_path: Path
) -> None:
    root = materialize_workspace(_notes_per_step(H1_CONDITION_PROFILES[code], _CASE), tmp_path)
    list_notes, read_note = file_tools(root)
    assert list_notes() == []
    assert _NOTE not in read_note("t3-w05-s1.md")


def test_reading_is_confined_to_the_workspace(tmp_path: Path) -> None:
    """A path out of the directory is a name that does not exist in it."""
    (tmp_path / "outside.md").write_text(_NOTE, encoding="utf-8")
    root = materialize_workspace({"t3-w05-s1": _NOTE}, tmp_path / "workspace")
    _, read_note = file_tools(root)
    assert _NOTE not in read_note("../outside.md")
    assert _NOTE in read_note("t3-w05-s1.md")


def test_workspace_arms_are_the_ones_that_materialize() -> None:
    materialising = {name for name, arm in GENERATOR_ARMS.items() if arm.notes}
    assert materialising == {"agentic-file", "agentic-notebook"}


@pytest.mark.parametrize("code", [ConditionCode.C0, ConditionCode.C1])
def test_reading_arms_refuse_the_conditions_they_cannot_serve(code: ConditionCode) -> None:
    """Reading tools are the evidence channel; write tools are the output channel."""
    profile = H1_CONDITION_PROFILES[code]
    reading = {name for name, arm in GENERATOR_ARMS.items() if arm.reads_evidence}
    assert reading == {
        "agentic",
        "agentic2",
        "agentic-file",
        "agentic-notebook",
        "compose-read",
    }
    assert not any(GENERATOR_ARMS[name].supports(profile) for name in reading)
    # Varying only the OUTPUT channel is an arm at every condition.
    assert GENERATOR_ARMS["compose"].supports(profile)
    assert GENERATOR_ARMS["packed"].supports(profile)


@pytest.mark.parametrize("code", [ConditionCode.C2, ConditionCode.C3])
def test_every_arm_serves_a_grounded_condition(code: ConditionCode) -> None:
    profile = H1_CONDITION_PROFILES[code]
    assert all(arm.supports(profile) for arm in GENERATOR_ARMS.values())


def test_a_unit_without_evidence_lists_no_documents() -> None:
    unit = StudyPackGenerationUnit(
        unit_id="unit:lo-1", lesson_objective_id="lo-1", objective_text="cylinders"
    )
    list_documents, read_document = reading_tools(unit)
    assert list_documents() == []
    assert "No document named" in read_document("t3-w05-s1")
