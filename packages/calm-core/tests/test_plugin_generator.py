"""A researcher makes a new material's plugin from a shell, by hand or from a description."""

from __future__ import annotations

import json
from pathlib import Path

import dspy
import pytest
from dspy.utils import DummyLM

from calm.cli import main
from calm.plugins.drafting import ATTEMPTS, MaterialDrafter
from calm.plugins.problems import errors_in
from calm.plugins.reader import read_plugins
from calm.plugins.scaffold import ScaffoldError, placeholder, write_plugin


def _drafted(part_name: str) -> dict[str, object]:
    material = {
        "label": "Concept maps",
        "description": "A concept map for each lesson objective, for learners to revise from.",
        "audience": "learner",
        "material": "a concept map of one objective",
        "reader": "{reader} who sat in this lesson",
        "unit": "lesson_objective",
        "parts": [
            {
                "name": "title",
                "description": "The objective in the learner's words",
                "type": "text",
            },
            {
                "name": part_name,
                "description": "Each link between two ideas",
                "type": "items",
                "min_items": 3,
                "fields": [
                    {"name": "source", "description": "An idea", "type": "text"},
                    {"name": "target", "description": "The idea it leads to", "type": "text"},
                ],
            },
        ],
        "requirements": ["Every idea in the map was taught in the lesson."],
        "skill_use_when": "Use when drawing a concept map of a lesson objective.",
        "skill_instructions": "Start from the objective. Link each idea to the next.",
    }
    return {"material": json.dumps(material)}


def test_a_new_plugin_with_placeholders_reads_whole(tmp_path: Path) -> None:
    write_plugin(tmp_path / "concept-maps", placeholder("concept-maps"))

    plugins, problems = read_plugins(tmp_path / "concept-maps")

    assert errors_in(problems) == []
    assert [plugin.name for plugin in plugins] == ["concept-maps"]


def test_a_plugin_is_never_written_over_another(tmp_path: Path) -> None:
    (tmp_path / "taken.txt").write_text("mine", encoding="utf-8")

    with pytest.raises(ScaffoldError, match="not empty"):
        write_plugin(tmp_path, placeholder("concept-maps"))


def test_a_name_that_cannot_be_a_type_is_refused() -> None:
    with pytest.raises(ScaffoldError, match="lowercase words"):
        placeholder("Concept_Maps")


def test_what_the_loader_refuses_goes_back_to_the_model() -> None:
    lm = DummyLM([_drafted("Links Between"), _drafted("links")])

    drafted = MaterialDrafter(lm=lm).draft("concept-maps", "A concept map per objective")

    assert drafted.problems == []
    assert drafted.new is not None
    assert drafted.new.parts[1]["min_items"] == 3
    refused = "a name must be snake_case: 'Links Between'"
    assert refused not in json.dumps(lm.history[0]["messages"])
    assert refused in json.dumps(lm.history[1]["messages"])


def test_a_draft_still_refused_after_every_attempt_comes_with_its_problems() -> None:
    lm = DummyLM([_drafted("Links Between")] * ATTEMPTS)

    drafted = MaterialDrafter(lm=lm).draft("concept-maps", "A concept map per objective")

    assert len(lm.history) == ATTEMPTS
    assert drafted.problems == [
        "com.getlatentic.calm/concept-maps.json: spec: a name must be snake_case: 'Links Between'"
    ]


def test_the_drafter_runs_on_the_model_it_is_given_not_the_configured_one() -> None:
    given = DummyLM([_drafted("links")])

    with dspy.context(lm=DummyLM([])):
        drafted = MaterialDrafter(lm=given).draft("concept-maps", "A concept map per objective")

    assert drafted.problems == []
    assert len(given.history) == 1


def test_the_command_writes_a_plugin_that_then_validates(
    tmp_path: Path, capsys: pytest.CaptureFixture[str]
) -> None:
    folder = tmp_path / "concept-maps"

    assert main(["plugin", "new", "concept-maps", "--into", str(folder)]) == 0
    assert main(["plugin", "validate", str(folder)]) == 0
    assert "ready to install" in capsys.readouterr().out


def test_the_command_drafts_from_a_description_with_the_model_named(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    named: list[str] = []

    def model(name: str) -> DummyLM:
        named.append(name)
        return DummyLM([_drafted("links")])

    monkeypatch.setattr(dspy, "LM", model)
    folder = tmp_path / "concept-maps"
    argv = ["plugin", "new", "concept-maps", "--into", str(folder)]

    assert main([*argv, "--describe", "A concept map per objective", "--model", "m/x"]) == 0
    assert named == ["m/x"]
    spec = json.loads((folder / "com.getlatentic.calm" / "concept-maps.json").read_text())
    assert spec["spec"]["unit"] == "lesson_objective"


def test_a_description_without_a_model_is_refused(tmp_path: Path) -> None:
    argv = ["plugin", "new", "concept-maps", "--into", str(tmp_path / "c"), "--describe", "x"]

    assert main(argv) == 2
