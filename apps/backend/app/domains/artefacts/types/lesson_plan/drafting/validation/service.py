from __future__ import annotations

import json
from pathlib import Path
from typing import cast

from jsonschema import Draft7Validator

from app.domains.artefacts.types.lesson_plan.drafting.validation.session_plan_rules import (
    validate_lesson_objective_step_alignment,
)
from app.domains.artefacts.types.lesson_plan.drafting.validation.types import (
    ContextMismatch,
    ValidationIssue,
)
from app.shared.json_types import JsonObject


def _load_schema() -> JsonObject:
    schema_path = Path(__file__).resolve().parents[1] / "schemas" / "session_plan.schema.json"
    return cast(JsonObject, json.loads(schema_path.read_text(encoding="utf-8")))


def validate_session_plan(session_plan: JsonObject) -> list[ValidationIssue]:
    validator = Draft7Validator(_load_schema())
    issues: list[ValidationIssue] = [
        {
            "path": list(error.path),
            "message": error.message,
        }
        for error in validator.iter_errors(session_plan)
    ]
    issues.extend(validate_lesson_objective_step_alignment(session_plan))
    return issues


def validate_session_plan_context(
    session_plan: JsonObject,
    session_context: JsonObject,
) -> list[ContextMismatch]:
    mismatches: list[ContextMismatch] = []
    for field in (
        "session_id",
        "subject",
        "track",
        "grade",
        "term",
        "week",
        "topic",
        "subtopic",
    ):
        expected = session_context.get(field)
        actual = session_plan.get(field)
        if expected is not None and actual != expected:
            mismatches.append(
                {
                    "field": field,
                    "expected": expected,
                    "actual": actual,
                }
            )
    return mismatches
