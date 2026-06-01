"""Lesson-plan revision executor: load latest version, revise, persist new version.

Bridges the generic revision thread to the lesson-plan domain — it reuses the
lesson-plan repository (load latest / persist revised version) and the
``LessonPlanReviser``. Other artefact types get their own executor later.
"""

from __future__ import annotations

from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.drafting.application.revision import (
    LessonPlanReviser,
)
from app.domains.artefacts.types.lesson_plan.infrastructure.repository import (
    get_plan_row,
    persist_revised_plan_version,
)
from app.shared.json_types import JsonObject


@dataclass(frozen=True)
class RevisionExecutionOutcome:
    """What an executor produced for one turn (persisted by the service)."""

    base_version_id: str
    result_version_id: str
    session_plan: JsonObject
    change_summary: str
    validation_passed: bool


def _format_highlight(highlight: JsonObject | None) -> str:
    if not highlight:
        return ""
    anchors = [
        f"{key}={highlight[key]}"
        for key in ("step_id", "block_id", "lesson_objective_id")
        if highlight.get(key)
    ]
    selected = str(highlight.get("selected_text") or "").strip()
    parts: list[str] = []
    if anchors:
        parts.append("anchor: " + ", ".join(anchors))
    if selected:
        parts.append(f'selected text: "{selected}"')
    return " | ".join(parts)


class LessonPlanRevisionExecutor:
    """Revises a lesson plan and persists the result as a new chained version."""

    artefact_type = "lesson_plan"

    def __init__(self, reviser: LessonPlanReviser | None = None) -> None:
        self.reviser = reviser or LessonPlanReviser()

    async def revise(
        self,
        *,
        db: AsyncSession,
        subject_id: str,
        thread_id: str,
        instruction: str,
        highlight: JsonObject | None,
        conversation_summary: str,
    ) -> RevisionExecutionOutcome:
        row = await get_plan_row(db, plan_or_version_id=subject_id)
        if row is None:
            raise LookupError("artefact_not_found")
        plan_version, plan = row
        current_plan = plan_version.session_plan or {}

        result = await self.reviser.revise_plan(
            current_session_plan=current_plan,
            highlighted_part=_format_highlight(highlight),
            instruction=instruction,
            conversation_summary=conversation_summary,
            plan_id=plan.plan_id,
            thread_id=thread_id,
        )
        new_version = await persist_revised_plan_version(
            db,
            plan_id=plan.plan_id,
            revised_session_plan=result.session_plan,
            parent_version_id=plan_version.version_id,
            run_metadata={
                "revision_thread_id": thread_id,
                "instruction": instruction,
                "validation_passed": result.validation_passed,
            },
        )
        return RevisionExecutionOutcome(
            base_version_id=plan_version.version_id,
            result_version_id=new_version.version_id,
            session_plan=result.session_plan,
            change_summary=result.change_summary,
            validation_passed=result.validation_passed,
        )
