"""Generate + persist the objective-indexed MCQ diagnostic for a lesson."""

from __future__ import annotations

import logging

from sqlalchemy import delete, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.assessments.application.diagnostic_generator import DiagnosticItemGenerator
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.replay.application.recorder import replay_context
from app.shared.json_types import JsonObject

logger = logging.getLogger(__name__)

_SUBTOPIC_SQL = text(
    """
    select coalesce(
        (select subtopic_id from lesson_periods where id::text = lpn.session_id),
        (select subtopic_id from class_sessions where session_id = lpn.session_id)
    ) as subtopic_id,
    pv.session_plan as session_plan
    from plan_versions pv
    join lesson_plans lpn on lpn.plan_id = pv.plan_id
    where pv.version_id = :version_id
    """
)


class DiagnosticGenerationError(Exception):
    """Raised when a diagnostic cannot be generated for a plan version."""


class DiagnosticGenerationService:
    def __init__(self, generator: DiagnosticItemGenerator | None = None) -> None:
        self.generator = generator or DiagnosticItemGenerator()

    async def generate_for_plan(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
        item_count: int = 2,
    ) -> int:
        """Generate item_count MCQ items per lesson objective and persist them.

        Idempotent per plan version: existing items for the plan are replaced.
        Returns the number of items written.
        """
        row = (await db.execute(_SUBTOPIC_SQL, {"version_id": plan_version_id})).first()
        if row is None:
            raise DiagnosticGenerationError("plan_version_not_found")
        subtopic_id, session_plan = row[0], row[1]
        if not subtopic_id:
            raise DiagnosticGenerationError("subtopic_not_resolved")
        if not isinstance(session_plan, dict):
            raise DiagnosticGenerationError("session_plan_invalid")

        subject = session_plan.get("subject") or "Mathematics"
        grade = session_plan.get("grade") or "JSS1"
        topic = session_plan.get("topic") or session_plan.get("subtopic") or ""
        objectives = [
            obj
            for obj in session_plan.get("lesson_plan_objectives", [])
            if isinstance(obj, dict) and obj.get("lesson_objective_id")
        ]
        if not objectives:
            raise DiagnosticGenerationError("no_objectives")

        # Replace any prior diagnostic for this plan version.
        await db.execute(
            delete(ExitTicketItem).where(ExitTicketItem.plan_version_id == plan_version_id)
        )

        written = 0
        with replay_context(
            kind="diagnostic",
            correlation_id=plan_version_id,
            plan_version_id=plan_version_id,
            subtopic_id=subtopic_id,
        ):
            written = await self._generate_objectives(
                db=db,
                objectives=objectives,
                subtopic_id=subtopic_id,
                plan_version_id=plan_version_id,
                subject=subject,
                grade=grade,
                topic=topic,
                item_count=item_count,
            )
        await db.commit()
        return written

    async def _generate_objectives(
        self,
        *,
        db: AsyncSession,
        objectives: list[JsonObject],
        subtopic_id: str,
        plan_version_id: str,
        subject: str,
        grade: str,
        topic: str,
        item_count: int,
    ) -> int:
        written = 0
        for objective in objectives:
            with replay_context(lesson_objective_id=str(objective["lesson_objective_id"])):
                items = await self.generator.generate(
                    objective_text=str(objective.get("objective_text") or ""),
                    subject=subject,
                    grade=grade,
                    topic=topic,
                    item_count=item_count,
                )
            for item in items:
                if item.correct_option not in item.options:
                    continue  # skip malformed item
                distractors: JsonObject = {
                    key: code
                    for key, code in item.distractor_misconceptions.items()
                    if key in item.options and key != item.correct_option
                }
                db.add(
                    ExitTicketItem(
                        subtopic_id=subtopic_id,
                        plan_version_id=plan_version_id,
                        lesson_objective_id=str(objective["lesson_objective_id"]),
                        stem=item.stem,
                        correct_option=item.correct_option,
                        options=item.options,
                        option_misconceptions=distractors or None,
                        difficulty=item.difficulty,
                    )
                )
                written += 1
        return written
