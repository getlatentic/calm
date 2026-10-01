"""Check a teacher's plan content against its lesson without saving it.

The manual-entry path saves only a plan that passes, and a plan import shows a writer every
issue after each change, so both read their issues from here.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from typing import Protocol

from pydantic import ValidationError
from pydantic_core import ErrorDetails

from app.domains.artefacts.types.lesson_plan.application.manual_entry import (
    assemble_manual_session_plan,
    curriculum_mapping_issues,
)
from app.domains.artefacts.types.lesson_plan.application.payload_builder import (
    SessionContextPayloadBuilder,
)
from app.domains.artefacts.types.lesson_plan.domain.types import SessionContext
from app.domains.artefacts.types.lesson_plan.drafting.schemas.session_plan import SessionPlan
from app.domains.artefacts.types.lesson_plan.drafting.validation.validator_service import (
    SessionPlanValidationResult,
)
from app.shared.json_types import JsonObject, JsonValue


class PlanValidator(Protocol):
    """Checks a plan against its schema, the drafting rules and the lesson's context."""

    def validate(
        self, session_plan: JsonObject, session_context: JsonObject
    ) -> SessionPlanValidationResult: ...


@dataclass(frozen=True)
class ManualPlanCheck:
    #: The content with the lesson's identity and curriculum objectives set.
    session_plan: JsonObject
    #: What stops it being saved, by check; empty when it passes.
    issues: JsonObject = field(default_factory=dict)

    @property
    def passes(self) -> bool:
        return not self.issues


def check_manual_plan(
    session_context: SessionContext, content: JsonObject, validator: PlanValidator
) -> ManualPlanCheck:
    """Every issue that stops ``content`` being saved as the lesson's plan."""
    payloads = SessionContextPayloadBuilder().build(session_context)
    curriculum = payloads.curriculum_scope.curriculum_objectives
    session_plan = assemble_manual_session_plan(session_context, curriculum, content)
    issues: JsonObject = {}
    if not curriculum:
        issues["curriculum_mapping"] = "this lesson has no curriculum objectives to map to"
    elif mapping := curriculum_mapping_issues(session_plan, curriculum):
        issues["curriculum_mapping"] = [*mapping]
    result = validator.validate(session_plan, payloads.validation_scope.model_dump(mode="json"))
    if result.schema_errors:
        issues["errors"] = [
            {"path": [*issue["path"]], "message": issue["message"]}
            for issue in result.schema_errors
        ]
    if result.context_errors:
        issues["context_errors"] = [
            {
                "field": found["field"],
                "expected": _scalar(found["expected"]),
                "actual": _scalar(found["actual"]),
            }
            for found in result.context_errors
        ]
    if model_issues := _model_issues(session_plan):
        issues["plan"] = [*model_issues]
    return ManualPlanCheck(session_plan, issues)


def _scalar(value: object) -> JsonValue:
    """A value the lesson's context holds, as JSON: itself, or its text."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    return str(value)


def _message(problem: ErrorDetails) -> str:
    """The model's own words for a check it raised, without pydantic's "Value error, " prefix."""
    raised = problem.get("ctx", {}).get("error")
    return (
        str(raised) if problem["type"] == "value_error" and raised is not None else problem["msg"]
    )


def _model_issues(session_plan: JsonObject) -> list[str]:
    """What the stored plan's own model refuses, which is checked again when it is saved."""
    try:
        SessionPlan.model_validate(session_plan)
    except ValidationError as error:
        return [
            f"{'.'.join(str(step) for step in problem['loc'])}: {_message(problem)}"
            for problem in error.errors()
        ]
    return []
