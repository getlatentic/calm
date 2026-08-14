"""Validate the frozen lesson plan used by a conditioned experiment."""

from typing import Protocol

from pydantic import ValidationError

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.experiments.domain.types import ConditionedInputsMissingError
from app.shared.session_plan_view import SessionPlanView


class SessionPlanReader(Protocol):
    """Read the frozen authored plan used by a conditioned execution."""

    async def get_plan_version(self, plan_version_id: str) -> PlanVersion | None: ...


async def validated_session_plan(
    experiments: SessionPlanReader,
    plan_version_id: str,
) -> SessionPlanView:
    """Return the authored session plan or its stable worker failure reason."""
    plan_version = await experiments.get_plan_version(plan_version_id)
    if plan_version is None:
        raise ConditionedInputsMissingError("plan_version_not_found")
    try:
        return SessionPlanView.model_validate(plan_version.session_plan)
    except ValidationError as exc:
        raise ConditionedInputsMissingError("plan_version_session_plan_missing") from exc
