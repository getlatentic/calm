from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from jsonschema import Draft7Validator


def _load_schema() -> dict[str, Any]:
    schema_path = Path(__file__).resolve().parent / "schemas" / "plan_ir.schema.json"
    return json.loads(schema_path.read_text(encoding="utf-8"))


def validate_plan_ir(plan_ir: dict[str, Any]) -> list[dict[str, Any]]:
    schema = _load_schema()
    validator = Draft7Validator(schema)
    errors = []
    for error in validator.iter_errors(plan_ir):
        errors.append({"path": list(error.path), "message": error.message})
    return errors


def validate_plan_ir_context(
    plan_ir: dict[str, Any], session_context: dict[str, Any]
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
        actual = plan_ir.get(field)
        if expected is not None and actual != expected:
            mismatches.append({"field": field, "expected": expected, "actual": actual})
    return mismatches
