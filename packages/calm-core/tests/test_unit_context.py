"""What a checker reads about the lesson when it checks one unit."""

from __future__ import annotations

from calm.engine.loop import unit_context
from calm.json_types import JsonObject

OBJECTIVES: list[JsonObject] = [{"lesson_objective_id": "lo1", "objective": "Find the LCM."}]
LESSON: JsonObject = {
    "subject": "Mathematics",
    "topic": "LCM and HCF",
    "objectives": OBJECTIVES,
    "steps": [{"step_id": "intro", "objective": ""}, {"step_id": "core1", "objective": "x"}],
}


def test_a_step_that_teaches_no_objective_still_reads_the_lessons_objectives() -> None:
    context = unit_context(LESSON, {"unit_id": "intro"})
    assert context["objectives"] == OBJECTIVES
    assert context["plan_step"] == {"step_id": "intro", "objective": ""}


def test_the_lessons_other_steps_are_not_read() -> None:
    assert "steps" not in unit_context(LESSON, {"unit_id": "intro"})
