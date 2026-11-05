"""The shipped plugins' check scripts find a draft's faults, run as the app runs them."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.domains.content.plugins.reader import read_files
from app.domains.content_engine.infrastructure.check_script import run_check_script
from app.shared.json_types import JsonObject

PLUGINS = Path(__file__).parents[3] / "plugins"
LONG = "Place value of a digit depends on its position in the number. " * 6


def _payload(type: str, source: JsonObject | None = None, **parts: JsonObject) -> JsonObject:
    sections = [{"unit_id": step, "label": step, "part": part} for step, part in parts.items()]
    return {"draft": {"type": type, "sections": sections}, "source": source}


async def _run(plugin: str, skill: str, payload: JsonObject) -> list[str]:
    files, problems = read_files(PLUGINS / plugin)
    assert problems == []
    return await run_check_script(files, f"skills/{skill}/scripts/check.py", payload)


@pytest.mark.asyncio
async def test_a_thin_lesson_note_step_and_a_question_asked_twice_are_sent_back() -> None:
    asked = {"questions_for_the_class": [{"question": "What is 1/4 + 2/4?"}]}
    faults = await _run(
        "lesson-note-writer",
        "writing-lesson-notes",
        _payload("lesson-note", core1={**asked, "teaching_points": [LONG]}, evaluation=asked),
    )

    assert [fault.split(":")[0] for fault in faults] == ["evaluation", "core1"]
    assert "add substance" in faults[0]
    assert "is also asked in evaluation" in faults[1]


@pytest.mark.asyncio
@pytest.mark.parametrize(
    ("plugin", "skill"),
    [
        ("revision-note-writer", "writing-revision-notes"),
        ("revision-note-learner-writer", "writing-learner-revision-notes"),
    ],
)
async def test_a_thin_revision_note_section_is_sent_back_for_class_and_learner_notes(
    plugin: str, skill: str
) -> None:
    part = {
        "explanation": "Short.",
        "worked_examples": [{"problem": "1 + 1"}],
        "practice": [{"question": "q"}, {"question": "q"}],
    }

    faults = await _run(plugin, skill, _payload("revision-note", s1=part))

    assert [fault.split(";")[0].split(":")[1].strip() for fault in faults] == [
        "the explanation holds 6 characters",
        "give at least 2 worked examples, from simple to harder",
        "give at least 3 practice questions, each with its answer and a worked solution "
        "where the answer alone would not show the method",
        "two practice questions are the same",
    ]


@pytest.mark.asyncio
async def test_a_class_test_question_that_cannot_be_graded_or_is_below_its_scale_is_sent_back() -> (
    None
):
    question = {
        "stem": "Which is larger?",
        "options": {"a": "5", "b": "5", "c": "7", "d": "9"},
        "correct_option": "C",
        "distractors": [{"option": "A", "misconception_code": "Bad Code"}],
    }
    source: JsonObject = {"objectives_by_step": {"s1": "Compare numbers up to billions"}}

    faults = await _run(
        "class-test-writer",
        "writing-class-tests",
        _payload("class-test", source, s1={"questions": [question]}),
    )

    assert faults == [
        "s1 question 1: the options must differ and the correct option must be one of A-D",
        "s1 question 1: give a misconception code for each wrong option: A, B, D",
        "s1 question 1: the misconception code 'Bad Code' for A is snake_case",
        "s1: the objective names numbers as large as 'Compare numbers up to billions': "
        "use that size in at least one question",
    ]


@pytest.mark.asyncio
async def test_a_well_formed_class_test_has_no_fault() -> None:
    question = {
        "stem": "What is 4 + 5?",
        "options": {"a": "8", "b": "9", "c": "10", "d": "11"},
        "correct_option": "B",
        "distractors": [
            {"option": option, "misconception_code": f"slip_{option.lower()}"} for option in "ACD"
        ],
    }

    faults = await _run(
        "class-test-writer",
        "writing-class-tests",
        _payload("class-test", s1={"questions": [question]}),
    )

    assert faults == []


def test_the_copies_of_a_check_file_are_the_same_in_every_plugin_that_carries_one() -> None:
    notes = PLUGINS / "lesson-note-writer/skills/writing-lesson-notes/scripts/lesson_note_rules"
    revision = PLUGINS / "revision-note-writer/skills/writing-revision-notes/scripts"
    learner = PLUGINS / "revision-note-learner-writer/skills/writing-learner-revision-notes/scripts"

    assert (notes / "text_checks.py").read_text() == (
        revision / "revision_note_rules/text_checks.py"
    ).read_text()
    assert {
        path.relative_to(revision): path.read_text()
        for path in revision.rglob("*")
        if path.is_file() and "__pycache__" not in path.parts
    } == {
        path.relative_to(learner): path.read_text()
        for path in learner.rglob("*")
        if path.is_file() and "__pycache__" not in path.parts
    }
