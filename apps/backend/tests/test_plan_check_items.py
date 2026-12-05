"""A plan's checks ask about new numbers, not the ones it has already worked."""

from __future__ import annotations

from calm.lesson_plan.plan_requirements import unmet


def _plan(core_block: dict[str, object], check: str, assessment: str) -> dict[str, object]:
    return {
        "steps": [
            {"step_id": "intro", "step_kind": "intro", "estimated_minutes": 5, "activities": []},
            {
                "step_id": "core1",
                "step_kind": "core",
                "lesson_objective_id": "lo1",
                "estimated_minutes": 20,
                "activities": [],
                "blocks": [core_block],
            },
            {
                "step_id": "evaluation",
                "step_kind": "evaluation",
                "estimated_minutes": 10,
                "activities": [],
                "blocks": [{"id": "e1", "type": "practice", "question": check}],
            },
        ],
        "lesson_plan_objectives": [{"lesson_objective_id": "lo1"}],
        "assessments": [{"question": assessment, "answer": "x", "rubric": "x"}],
    }


WORKED = {"id": "w", "type": "worked_example", "problem": "Calculate: 5 × 1/4"}


def _repeats(plan: dict[str, object]) -> list[str]:
    return [line for line in unmet(plan, duration_minutes=40) if "same numbers" in line]


def test_an_evaluation_question_on_the_numbers_of_a_worked_example_is_a_repeat() -> None:
    found = _repeats(_plan(WORKED, "Find 5 × 1/4.", "Find 2 × 3/5."))
    assert len(found) == 1 and "evaluation e1" in found[0] and "worked_example" in found[0]


def test_an_assessment_on_the_numbers_of_a_practice_question_is_a_repeat() -> None:
    practice = {"id": "p", "type": "practice", "question": "Calculate: 3 × 2/5"}
    found = _repeats(_plan(practice, "Find 4 × 1/3.", "3 times 2/5 is how much?"))
    assert len(found) == 1 and "assessment 1" in found[0]


def test_checks_on_new_numbers_are_not_repeats() -> None:
    assert _repeats(_plan(WORKED, "Find 4 × 1/3.", "Find 2 × 3/5.")) == []


def test_numbers_in_a_different_order_are_a_different_question() -> None:
    assert _repeats(_plan(WORKED, "Find 1/4 × 5.", "Find 2 × 3/5.")) == []


def test_a_question_with_one_number_is_never_called_a_repeat() -> None:
    worked = {"id": "w", "type": "worked_example", "problem": "Name the prime after 7"}
    assert _repeats(_plan(worked, "Is 7 prime?", "Is 7 odd?")) == []
