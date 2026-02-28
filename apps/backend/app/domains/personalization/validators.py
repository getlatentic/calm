from __future__ import annotations

import json
from pathlib import Path
from typing import Any

from jsonschema import Draft7Validator

from app.domains.personalization.subject_catalog import load_subject_catalog


def _load_program_schema() -> dict[str, Any]:
    schema_path = Path(__file__).resolve().parent / "schemas" / "program_ir.schema.json"
    return json.loads(schema_path.read_text(encoding="utf-8"))


def validate_program_ir(program_ir: dict[str, Any]) -> list[dict[str, Any]]:
    schema = _load_program_schema()
    validator = Draft7Validator(schema)
    errors = []
    for error in validator.iter_errors(program_ir):
        errors.append({"path": list(error.path), "message": error.message})
    return errors


def validate_student_subject_profile(
    *,
    field_of_study: str | None,
    trade_subject: str | None,
    field_core_subjects: list[str] | None,
) -> list[str]:
    catalog = load_subject_catalog()
    fields = catalog.get("fields_of_study", {})
    trade_subjects = set(catalog.get("trade_subjects", []))
    errors: list[str] = []

    if field_of_study is None and trade_subject is None and field_core_subjects is None:
        return errors

    if field_of_study is None:
        errors.append("field_of_study_required")
        return errors

    if field_of_study not in fields:
        errors.append("field_of_study_invalid")
        return errors

    if trade_subject is None:
        errors.append("trade_subject_required")
    elif trade_subject not in trade_subjects:
        errors.append("trade_subject_invalid")

    if field_core_subjects is None:
        errors.append("field_core_subjects_required")
    else:
        normalized = [subject.strip() for subject in field_core_subjects]
        if len(normalized) != 3:
            errors.append("field_core_subjects_must_be_three")
        if len(set(normalized)) != len(normalized):
            errors.append("field_core_subjects_duplicate")
        allowed = set(fields[field_of_study])
        invalid_subjects = [subject for subject in normalized if subject not in allowed]
        if invalid_subjects:
            errors.append("field_core_subjects_invalid")

    return errors
