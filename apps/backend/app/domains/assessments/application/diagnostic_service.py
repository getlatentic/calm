"""Generate + persist the objective-indexed MCQ diagnostic for a lesson."""

from __future__ import annotations

import json
import logging

from pydantic import ValidationError
from sqlalchemy import delete, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.assessments.application.diagnostic_generator import DiagnosticItemGenerator
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.replay.application.recorder import replay_context
from app.shared.json_types import JsonObject
from app.shared.session_plan_view import LessonPlanObjectiveView, SessionPlanView

logger = logging.getLogger(__name__)

_SUBTOPIC_SQL = text(
    """
    select lp.subtopic_id as subtopic_id,
           pv.session_plan as session_plan
    from plan_versions pv
    join lesson_plans lpn on lpn.plan_id = pv.plan_id
    join lesson_periods lp on lp.id = lpn.lesson_period_id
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
        subtopic_id, raw_session_plan = row[0], row[1]
        if not subtopic_id:
            raise DiagnosticGenerationError("subtopic_not_resolved")
        if isinstance(raw_session_plan, str):
            raw_session_plan = json.loads(raw_session_plan)
        try:
            session_plan = SessionPlanView.model_validate(raw_session_plan)
        except ValidationError as exc:
            raise DiagnosticGenerationError("session_plan_invalid") from exc

        subject = session_plan.subject or "Mathematics"
        grade = session_plan.grade or "JSS1"
        topic = session_plan.topic or session_plan.subtopic or ""
        objectives = [obj for obj in session_plan.lesson_plan_objectives if obj.lesson_objective_id]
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
        objectives: list[LessonPlanObjectiveView],
        subtopic_id: str,
        plan_version_id: str,
        subject: str,
        grade: str,
        topic: str,
        item_count: int,
    ) -> int:
        written = 0
        for objective in objectives:
            with replay_context(lesson_objective_id=objective.lesson_objective_id):
                items = await self.generator.generate(
                    objective_text=objective.objective_text or "",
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
                        lesson_objective_id=objective.lesson_objective_id,
                        stem=item.stem,
                        correct_option=item.correct_option,
                        options=item.options,
                        option_misconceptions=distractors or None,
                        difficulty=item.difficulty,
                    )
                )
                written += 1
        return written
