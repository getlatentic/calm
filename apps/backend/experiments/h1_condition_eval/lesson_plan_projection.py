"""Project a canonical lesson document into the plan shape the surfaces already read.

Nothing downstream changes. ``rater_packets``, the evidence projector, ``student_tasks``
and the worksheet renderer keep taking the same dict; it is now *derived* from a
document plus her note files instead of being a second, hand-maintained copy of both.

That is the whole claim, and it is testable: for a migrated lesson this projection must
equal the frozen entry in ``eval_set.json`` exactly. ``diff`` is the test.

    uv run python -m experiments.h1_condition_eval.lesson_plan_projection plan lessons/t3-w05.xml
    uv run python -m experiments.h1_condition_eval.lesson_plan_projection diff lessons/t3-w05.xml
"""

from __future__ import annotations

import argparse
import json
from pathlib import Path
from typing import Any

from experiments.h1_condition_eval.dataset import EVAL_SET_PATH
from experiments.h1_condition_eval.lesson_document import Lesson, Section, Step, load

HERE = Path(__file__).parent

# How a note region reaches a plan block. Her heading is content in an explanation and
# scaffolding on set work — "Student activity" names the block's role, and the role is
# now an attribute, so repeating it in the question text would be the third copy.
_ROLE_TO_BLOCK = {
    "explanation": "explanation",
    "worked-example": "worked_example",
    "set-work": "practice",
    "recall": None,
}


def _block(section: Section) -> dict[str, Any] | None:
    kind = _ROLE_TO_BLOCK[section.role]
    if kind is None or not section.delivered:
        return None
    if kind == "practice":
        return {"id": section.id, "type": kind, "question": section.body, "answer": ""}
    heading = f"**{section.heading}**\n\n" if section.heading else ""
    return {"id": section.id, "type": kind, "content": heading + section.body}


def _question_block(question: Any) -> dict[str, Any]:
    text = question.text or "\n".join(f"({label}) {body}" for label, body in question.parts)
    block = {"id": question.id, "type": "practice", "question": text, "answer": ""}
    if question.objective:
        block["lesson_objective_id"] = question.objective
    return block


def _step(step: Step, lesson: Lesson) -> dict[str, Any]:
    objective = {o.id: o for o in lesson.objectives}.get(step.objective or "")
    projected: dict[str, Any] = {"step_id": step.id, "step_kind": step.kind}
    if step.instructional_type and step.kind != "core":
        projected["instructional_type"] = step.instructional_type
    projected["title"] = step.title
    projected["content"] = step.prose
    projected["estimated_minutes"] = step.minutes
    projected["activities"] = [
        {
            "who": activity.who,
            "what": activity.what,
            **({} if activity.sets_work is None else {"sets_work": activity.sets_work}),
        }
        for activity in step.activities
    ]
    if step.note_path is not None:
        projected["note"] = step.note_text
        projected["note_file"] = f"notes/{step.id}.md"
    projected["blocks"] = [
        block for block in (_block(section) for section in step.sections) if block
    ] + [_question_block(question) for question in step.questions]
    if objective:
        projected["lesson_objective_id"] = objective.id
        projected["kc_type"] = objective.kc_type
        projected["instructional_type"] = step.instructional_type
    return projected


def plan(lesson: Lesson) -> dict[str, Any]:
    """The lesson as a session plan, with everything derivable derived."""
    curriculum = {objective.id: objective.text for objective in lesson.curriculum}
    return {
        "plan_id": lesson.attrs["plan-id"],
        "session_id": lesson.attrs["session-id"],
        "subject": lesson.attrs["subject"],
        "track": lesson.attrs["track"],
        "grade": lesson.attrs["grade"],
        "term": lesson.attrs["term"],
        "week": int(lesson.attrs["week"]),
        "topic": lesson.attrs["topic"],
        "subtopic": lesson.attrs["subtopic"],
        "curriculum_objectives": [
            {
                "curriculum_objective_id": objective.id,
                "objective_text": objective.text,
                "objective_order": order,
            }
            for order, objective in enumerate(lesson.curriculum, start=1)
        ],
        "lesson_plan_objectives": [
            {
                "lesson_objective_id": objective.id,
                "objective_text": objective.text,
                "objective_order": order,
                "curriculum_objective_id": objective.curriculum,
                "curriculum_objective_text": curriculum[objective.curriculum],
                "kc_type": objective.kc_type,
                "kc_focus": objective.text,
            }
            for order, objective in enumerate(lesson.objectives, start=1)
        ],
        "steps": [_step(step, lesson) for step in lesson.steps],
        "entry_behaviour": list(lesson.entry_behaviour),
        "instructional_materials": list(lesson.materials),
        "references": list(lesson.references),
        "misconceptions": [],
        "assessments": [],
    }


def _differences(projected: Any, frozen: Any, path: str = "") -> list[str]:
    """Every place the two disagree, addressed so it can be looked at."""
    if isinstance(projected, dict) and isinstance(frozen, dict):
        return [
            line
            for key in sorted(set(projected) | set(frozen))
            for line in _differences(projected.get(key), frozen.get(key), f"{path}.{key}")
        ]
    if isinstance(projected, list) and isinstance(frozen, list):
        if len(projected) != len(frozen):
            return [f"{path}: {len(projected)} projected, {len(frozen)} frozen"]
        return [
            line
            for index, (left, right) in enumerate(zip(projected, frozen, strict=True))
            for line in _differences(left, right, f"{path}[{index}]")
        ]
    if projected != frozen:
        return [f"{path}:\n    projected {projected!r}\n    frozen    {frozen!r}"]
    return []


def diff(path: Path) -> int:
    lesson = load(path)
    frozen = next(
        (
            case["plan"]
            for case in json.loads(EVAL_SET_PATH.read_text())["cases"]
            if case["lesson"] == lesson.id
        ),
        None,
    )
    if frozen is None:
        raise SystemExit(f"{lesson.id} is not in {EVAL_SET_PATH.name}")
    found = _differences(plan(lesson), frozen)
    if not found:
        print(f"{lesson.id}: the projection equals the frozen plan exactly")
        return 0
    print(f"{lesson.id}: {len(found)} difference(s) from the frozen plan\n")
    for line in found:
        print(f"  {line}")
    return 1


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("command", choices=("plan", "diff"))
    parser.add_argument("path", type=Path)
    args = parser.parse_args()
    path = args.path if args.path.is_absolute() else HERE / args.path
    if args.command == "diff":
        return diff(path)
    print(json.dumps(plan(load(path)), indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
