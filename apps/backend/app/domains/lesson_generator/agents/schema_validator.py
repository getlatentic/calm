from __future__ import annotations

from dataclasses import dataclass
from typing import Any

from app.domains.lesson_generator.validators import (
    validate_plan_ir,
    validate_plan_ir_context,
)


@dataclass(frozen=True)
class SchemaValidationResult:
    schema_errors: list[dict[str, Any]]
    context_errors: list[dict[str, Any]]


class SchemaValidatorAgent:
    def validate(
        self, plan_ir: dict[str, Any], session_context: dict[str, Any]
    ) -> SchemaValidationResult:
        schema_errors = validate_plan_ir(plan_ir)
        context_errors = validate_plan_ir_context(plan_ir, session_context)
        return SchemaValidationResult(
            schema_errors=schema_errors,
            context_errors=context_errors,
        )
