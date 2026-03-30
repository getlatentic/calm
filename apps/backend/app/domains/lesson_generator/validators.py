from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from jsonschema import Draft7Validator


def _load_schema() -> dict[str, Any]:
    schema_path = Path(__file__).resolve().parent / "schemas" / "session_plan.schema.json"
    return json.loads(schema_path.read_text(encoding="utf-8"))


def validate_session_plan(session_plan: dict[str, Any]) -> list[dict[str, Any]]:
    schema = _load_schema()
    validator = Draft7Validator(schema)
    errors = []
    for error in validator.iter_errors(session_plan):
        errors.append({"path": list(error.path), "message": error.message})
    errors.extend(_validate_lesson_objective_step_alignment(session_plan))
    return errors


def _validate_lesson_objective_step_alignment(session_plan: dict[str, Any]) -> list[dict[str, Any]]:
    errors: list[dict[str, Any]] = []
    curriculum_objectives = session_plan.get("curriculum_objectives") or []
    lesson_objectives = session_plan.get("lesson_plan_objectives") or []
    steps = session_plan.get("steps") or []

    curriculum_ids = {
        item.get("curriculum_objective_id")
        for item in curriculum_objectives
        if isinstance(item, dict)
    }
    lesson_objective_ids: list[str] = []
    lesson_objective_kc_types: dict[str, str] = {}
    lesson_objective_focuses: set[tuple[str, str, str, str]] = set()

    for item in lesson_objectives:
        if not isinstance(item, dict):
            continue
        lesson_objective_id = item.get("lesson_objective_id")
        curriculum_objective_id = item.get("curriculum_objective_id")
        kc_type = item.get("kc_type")
        kc_focus = str(item.get("kc_focus") or "").strip()
        source_form = str(item.get("source_form") or "").strip()
        target_form = str(item.get("target_form") or "").strip()
        if not lesson_objective_id:
            errors.append(
                {"path": ["lesson_plan_objectives"], "message": "lesson_objective_id is required"}
            )
            continue
        lesson_objective_ids.append(lesson_objective_id)
        if kc_type not in {"concept", "procedure", "representation"}:
            errors.append(
                {
                    "path": ["lesson_plan_objectives", lesson_objective_id],
                    "message": "kc_type must be concept, procedure, or representation",
                }
            )
        else:
            lesson_objective_kc_types[lesson_objective_id] = kc_type
        if not kc_focus:
            errors.append(
                {
                    "path": ["lesson_plan_objectives", lesson_objective_id],
                    "message": "kc_focus is required",
                }
            )
        focus_key = (
            str(curriculum_objective_id or "").strip(),
            kc_focus.lower(),
            source_form.lower(),
            target_form.lower(),
        )
        if kc_focus and focus_key in lesson_objective_focuses:
            errors.append(
                {
                    "path": ["lesson_plan_objectives", lesson_objective_id],
                    "message": (
                        "sibling lesson objectives must differ in kc_focus or "
                        "source/target form"
                    ),
                }
            )
        lesson_objective_focuses.add(focus_key)
        if curriculum_ids and curriculum_objective_id not in curriculum_ids:
            errors.append(
                {
                    "path": ["lesson_plan_objectives", lesson_objective_id],
                    "message": (
                        "curriculum_objective_id must match a curriculum "
                        "objective in the plan"
                    ),
                }
            )

    if len(lesson_objective_ids) > 4:
        errors.append(
            {
                "path": ["lesson_plan_objectives"],
                "message": "lesson plan may define at most four core lesson objectives",
            }
        )

    intro_steps = [
        step
        for step in steps
        if isinstance(step, dict) and step.get("step_kind") == "intro"
    ]
    evaluation_steps = [
        step
        for step in steps
        if isinstance(step, dict) and step.get("step_kind") == "evaluation"
    ]
    core_steps = [
        step
        for step in steps
        if isinstance(step, dict) and step.get("step_kind") == "core"
    ]

    if len(intro_steps) != 1:
        errors.append({"path": ["steps"], "message": "exactly one intro step is required"})
    if len(evaluation_steps) != 1:
        errors.append({"path": ["steps"], "message": "exactly one evaluation step is required"})

    core_step_counts: dict[str, int] = {}
    for step in core_steps:
        lesson_objective_id = step.get("lesson_objective_id")
        if lesson_objective_id not in lesson_objective_ids:
            errors.append(
                {
                    "path": ["steps", step.get("step_id")],
                    "message": "core step must reference a valid lesson objective",
                }
            )
            continue
        if step.get("kc_type") not in {"concept", "procedure", "representation"}:
            errors.append(
                {
                    "path": ["steps", step.get("step_id")],
                    "message": "core step must define kc_type",
                }
            )
        if lesson_objective_kc_types.get(lesson_objective_id) != step.get("kc_type"):
            errors.append(
                {
                    "path": ["steps", step.get("step_id")],
                    "message": "core step kc_type must match the linked lesson objective kc_type",
                }
            )
        blocks = [
            block
            for block in step.get("blocks", [])
            if isinstance(block, dict) and block.get("type")
        ]
        block_types = {block.get("type") for block in blocks}
        if "explanation" not in block_types:
            errors.append(
                {
                    "path": ["steps", step.get("step_id")],
                    "message": "core steps must include an explanation block",
                }
            )
        if step.get("kc_type") == "concept" and "worked_example" in block_types:
            errors.append(
                {
                    "path": ["steps", step.get("step_id")],
                    "message": "concept core steps must not include worked_example blocks",
                }
            )
        if step.get("kc_type") in {"procedure", "representation"}:
            if not {"worked_example", "practice"}.issubset(block_types):
                errors.append(
                    {
                        "path": ["steps", step.get("step_id")],
                        "message": (
                            "procedure and representation core steps require "
                            "worked_example and practice blocks"
                        ),
                    }
                )
        derived_instructional_type = (
            "explain_example_practice"
            if "worked_example" in block_types
            else "explain_practice"
            if "practice" in block_types
            else "explain_only"
        )
        if step.get("instructional_type") != derived_instructional_type:
            errors.append(
                {
                    "path": ["steps", step.get("step_id")],
                    "message": f"core step instructional_type must be {derived_instructional_type}",
                }
            )
        core_step_counts[lesson_objective_id] = core_step_counts.get(lesson_objective_id, 0) + 1

    for lesson_objective_id in lesson_objective_ids:
        if core_step_counts.get(lesson_objective_id) != 1:
            errors.append(
                {
                    "path": ["lesson_plan_objectives", lesson_objective_id],
                    "message": "each lesson objective must map to exactly one core step",
                }
            )

    for step in intro_steps + evaluation_steps:
        if step.get("lesson_objective_id"):
            errors.append(
                {
                    "path": ["steps", step.get("step_id")],
                    "message": "global steps must not carry lesson_objective_id",
                }
            )
        if step.get("kc_type"):
            errors.append(
                {
                    "path": ["steps", step.get("step_id")],
                    "message": "global steps must not carry kc_type",
                }
            )

    if evaluation_steps:
        evaluation_step = evaluation_steps[0]
        evaluation_blocks = [
            block
            for block in evaluation_step.get("blocks", [])
            if isinstance(block, dict) and block.get("type")
        ]
        if evaluation_step.get("instructional_type") != "check":
            errors.append(
                {
                    "path": ["steps", evaluation_step.get("step_id")],
                    "message": "evaluation steps must use instructional_type='check'",
                }
            )
        if not evaluation_blocks:
            errors.append(
                {
                    "path": ["steps", evaluation_step.get("step_id")],
                    "message": "evaluation must contain practice blocks",
                }
            )
        covered_objectives: set[str] = set()
        for block in evaluation_blocks:
            if block.get("type") != "practice":
                errors.append(
                    {
                        "path": ["steps", evaluation_step.get("step_id")],
                        "message": "evaluation steps may only contain practice blocks",
                    }
                )
                continue
            covered_id = block.get("lesson_objective_id")
            if covered_id not in lesson_objective_ids:
                errors.append(
                    {
                        "path": ["steps", evaluation_step.get("step_id")],
                        "message": (
                            "evaluation practice blocks must reference a valid "
                            "lesson objective"
                        ),
                    }
                )
                continue
            covered_objectives.add(covered_id)
        missing_coverage = sorted(set(lesson_objective_ids) - covered_objectives)
        if missing_coverage:
            errors.append(
                {
                    "path": ["steps", evaluation_step.get("step_id")],
                    "message": "evaluation must cover every lesson objective: "
                    + ", ".join(missing_coverage),
                }
            )

    return errors


def validate_session_plan_context(
    session_plan: dict[str, Any], session_context: dict[str, Any]
) -> list[dict[str, Any]]:
    mismatches = []
    for field in [
        "session_id",
        "subject",
        "track",
        "grade",
        "term",
        "week",
        "topic",
        "subtopic",
    ]:
        expected = session_context.get(field)
        actual = session_plan.get(field)
        if expected is not None and actual != expected:
            mismatches.append({"field": field, "expected": expected, "actual": actual})
    return mismatches
