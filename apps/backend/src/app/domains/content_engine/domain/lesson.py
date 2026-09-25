"""The lesson a writer builds from: its units, and what it may read about each.

A writer reads the plan's own fields and the lesson's approved note, never a note a teacher
left on a plan step: only an approved note is ever read as the lesson's note.
"""

from __future__ import annotations

from collections.abc import Mapping
from dataclasses import dataclass

from app.domains.artefacts.core.domain.parts import Unit
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import SessionPlanView

LESSON_UNIT_ID = "lesson"


@dataclass(frozen=True)
class LessonUnit:
    """One thing a part covers: the lesson, one of its objectives, or one plan step."""

    unit_id: str
    label: str


def lesson_units(plan: SessionPlanView, unit: Unit) -> tuple[LessonUnit, ...]:
    """The units of ``plan`` a part is written for, in the plan's order."""
    if unit is Unit.LESSON:
        return (LessonUnit(LESSON_UNIT_ID, plan.title or plan.topic or "The lesson"),)
    if unit is Unit.LESSON_OBJECTIVE:
        return tuple(
            LessonUnit(objective.lesson_objective_id, objective.objective_text or "")
            for objective in plan.lesson_plan_objectives
        )
    return tuple(LessonUnit(step.step_id, step.title or step.step_kind) for step in plan.steps)


def lesson_material(plan: SessionPlanView, note_sections: Mapping[str, str]) -> JsonObject:
    """Everything a writer may read about the lesson, keyed the way units are."""
    objectives = {
        objective.lesson_objective_id: objective.objective_text or ""
        for objective in plan.lesson_plan_objectives
    }
    return {
        "subject": plan.subject or "",
        "grade": plan.grade or "",
        "topic": plan.topic or "",
        "subtopic": plan.subtopic or "",
        "title": plan.title or "",
        "entry_behaviour": list(plan.entry_behaviour),
        "instructional_materials": list(plan.instructional_materials),
        "misconceptions": list(plan.misconceptions),
        "objectives": [
            {"lesson_objective_id": objective_id, "objective": text}
            for objective_id, text in objectives.items()
        ],
        "steps": [
            {
                "step_id": step.step_id,
                "step_kind": step.step_kind,
                "lesson_objective_id": step.lesson_objective_id,
                "objective": objectives.get(step.lesson_objective_id or "", ""),
                "title": step.title or "",
                "content": step.content or "",
                "activities": list(step.activities),
                "lesson_note": note_sections.get(step.step_id, ""),
            }
            for step in plan.steps
        ],
        "has_approved_lesson_note": bool(note_sections),
    }
