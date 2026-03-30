from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.domains.lesson_generator.validators import (
    validate_session_plan,
    validate_session_plan_context,
)


@dataclass(frozen=True)
class SchemaValidationResult:
    schema_errors: list[dict[str, Any]]
    context_errors: list[dict[str, Any]]


class SchemaValidatorAgent:
    def validate(
        self, session_plan: dict[str, Any], session_context: dict[str, Any]
    ) -> SchemaValidationResult:
        schema_errors = validate_session_plan(session_plan)
        context_errors = validate_session_plan_context(session_plan, session_context)
        return SchemaValidationResult(
            schema_errors=schema_errors,
            context_errors=context_errors,
        )
