"""A learner's chosen options are graded against the class test's items, then scored."""

from __future__ import annotations

import json
from pathlib import Path

from calm.learners.answers import ExitAssessmentAnswer, grade_answers
from calm.learners.building import LearnerStateService
from calm.learners.scoring import score_objective_diagnostic
from calm.revision_note.learner_state_input import learner_inputs_from

from calm_dspy.cli.notes_command import class_test_items, learner_answers

LESSON = Path(__file__).parent / "lesson"
ITEMS = class_test_items(json.loads((LESSON / "class-test.json").read_text(encoding="utf-8")))


def test_a_wrong_option_is_graded_with_the_misconception_it_shows() -> None:
    graded = grade_answers(
        ITEMS,
        [
            ExitAssessmentAnswer(item_id="q1", selected_option="B"),
            ExitAssessmentAnswer(item_id="q3", selected_option="B"),
        ],
    )

    assert [(g.item_id, g.is_correct, g.misconception_code) for g in graded] == [
        ("q1", False, "adds_denominators"),
        ("q3", True, None),
    ]
    assert graded[0].chosen_option == "B" and graded[0].correct_option == "A"


def test_an_answer_to_no_item_of_the_test_is_left_out() -> None:
    assert grade_answers(ITEMS, [ExitAssessmentAnswer(item_id="q9", selected_option="A")]) == []


def test_each_learners_answers_become_their_state_by_objective() -> None:
    answers = learner_answers(LESSON / "answers.csv")

    assert list(answers) == ["learner-a", "learner-b"]
    results = score_objective_diagnostic(grade_answers(ITEMS, answers["learner-b"]))
    state = LearnerStateService().build(
        student_id="learner-b",
        student_profile=None,
        diagnostic_results=results.model_dump(mode="json", exclude_none=True),
    )
    inputs = learner_inputs_from(state)

    assert inputs.marked_questions == {"lo01": 2, "lo02": 2}
    lo01 = inputs.states["lo01"]
    assert lo01.misconception is not None and "denominator" in lo01.misconception
    assert [item.student_choice for item in lo01.evidence_items] == ["B", "A"]
    assert inputs.bands["lo01"] != inputs.bands["lo02"]
