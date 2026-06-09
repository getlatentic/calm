"""Lesson-plan revision executor: load latest version, revise, persist new version.

Bridges the generic revision thread to the lesson-plan domain — it reuses the
lesson-plan repository (load latest / persist revised version) and the
``LessonPlanReviser``. Other artefact types get their own executor later.
"""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.errors import ArtefactRevisionError
from app.domains.artefact_revision.application.executor import RevisionExecutionOutcome
from app.domains.artefact_revision.application.highlight import format_highlight
from app.domains.artefacts.types.lesson_plan.drafting.application.revision import (
    LessonPlanReviser,
    LessonPlanRevisionError,
)
from app.domains.artefacts.types.lesson_plan.infrastructure.repository import (
    get_plan_row,
    persist_revised_plan_version,
)
from app.shared.json_types import JsonObject


class LessonPlanRevisionExecutor:
    """Revises a lesson plan and persists the result as a new chained version."""

    artefact_type = "lesson_plan"

    def __init__(self, reviser: LessonPlanReviser | None = None) -> None:
        self.reviser = reviser or LessonPlanReviser()

    async def current_artefact(
        self,
        *,
        db: AsyncSession,
        subject_id: str,
    ) -> tuple[str | None, JsonObject | None]:
        """Return the latest ``(plan_version_id, session_plan)`` for the subject id."""
        row = await get_plan_row(db, plan_or_version_id=subject_id)
        if row is None:
            return None, None
        plan_version, _plan = row
        return plan_version.version_id, plan_version.session_plan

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

        try:
            result = await self.reviser.revise_plan(
                current_session_plan=current_plan,
                highlighted_part=format_highlight(
                    highlight, ("step_id", "block_id", "lesson_objective_id")
                ),
                instruction=instruction,
                conversation_summary=conversation_summary,
                plan_id=plan.plan_id,
                thread_id=thread_id,
            )
        except LessonPlanRevisionError as error:
            # Every attempt failed to produce a schema-valid plan. Surface a clean
            # 422 (the chat renders "Revision failed — please try again") rather
            # than letting the raw parse error escape as a 500.
            raise ArtefactRevisionError(
                422,
                "The assistant couldn't apply that change cleanly. Try rephrasing, "
                "or make the edit by hand.",
            ) from error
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
