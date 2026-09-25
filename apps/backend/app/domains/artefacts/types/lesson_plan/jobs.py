"""Drafting a lesson plan as a job: the model takes minutes, and the teacher's page follows."""

from __future__ import annotations

from app.db.session import AsyncSessionLocal
from app.domains.artefacts.types.lesson_plan.api.schemas import PlanGenerateRequest
from app.domains.artefacts.types.lesson_plan.deps import lesson_plan_service
from app.shared.json_types import JsonObject


def drafting_subject(session_id: str) -> str:
    """What one draft acts on: asking again for the same lesson follows the same job."""
    return f"lesson:{session_id}"


async def generate_lesson_plan(request: JsonObject) -> JsonObject:
    """Draft the plan, and say where it is."""
    async with AsyncSessionLocal() as db:
        drafted = await lesson_plan_service(db).generate(
            PlanGenerateRequest.model_validate(request)
        )
    return {"plan_id": drafted.plan_id, "version_id": drafted.version_id}
