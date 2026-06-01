from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.assessments.application.scoring import score_objective_diagnostic
from app.domains.assessments.infrastructure.repository import AssessmentRepository
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.assessments.schemas import (
    ExitAssessmentObjectiveQuestions,
    ExitAssessmentQuestionsResponse,
    ExitAssessmentSubmitRequest,
    ExitTicketSubmissionCreateRequest,
)
from app.shared.ids import PublicIdPrefix, new_public_id
from app.shared.json_types import JsonObject

_PRACTICE_BLOCK_TYPES = {"practice", "worked_example"}


@dataclass(frozen=True)
class AssessmentApplicationError(Exception):
    status_code: int
    detail: str


class AssessmentApplicationService:
    def __init__(self, repository: AssessmentRepository | None = None) -> None:
        self.repository = repository or AssessmentRepository()

    async def create_exit_ticket_submission(
        self,
        *,
        db: AsyncSession,
        payload: ExitTicketSubmissionCreateRequest,
    ) -> ExitTicketSubmission:
        await self._require_student_and_plan(db, payload.student_id, payload.plan_version_id)
        return await self._persist_submission(
            db,
            student_id=payload.student_id,
            plan_version_id=payload.plan_version_id,
            results=payload.results,
            diagnostic_id=payload.diagnostic_id,
        )

    async def submit_exit_assessment(
        self,
        *,
        db: AsyncSession,
        payload: ExitAssessmentSubmitRequest,
    ) -> ExitTicketSubmission:
        """Score a student's graded responses into the objective-indexed
        diagnostic and persist it — the input that drives P1 personalisation."""
        await self._require_student_and_plan(db, payload.student_id, payload.plan_version_id)
        results = score_objective_diagnostic(payload.item_responses, payload.survey)
        return await self._persist_submission(
            db,
            student_id=payload.student_id,
            plan_version_id=payload.plan_version_id,
            results=results,
            diagnostic_id=payload.diagnostic_id,
        )

    async def get_exit_assessment_questions(
        self,
        *,
        db: AsyncSession,
        plan_version_id: str,
    ) -> ExitAssessmentQuestionsResponse:
        """Serve the lesson's per-objective assessment items for the student tool
        to render (questions only — answers are not exposed)."""
        plan_version = await self.repository.get_plan_version(db, plan_version_id)
        if plan_version is None:
            raise AssessmentApplicationError(404, "plan_version_not_found")
        session_plan = (
            plan_version.session_plan if isinstance(plan_version.session_plan, dict) else {}
        )
        return self._questions_from_session_plan(plan_version_id, session_plan)

    async def _require_student_and_plan(
        self, db: AsyncSession, student_id: str, plan_version_id: str
    ) -> None:
        if await self.repository.get_student(db, student_id) is None:
            raise AssessmentApplicationError(404, "student_not_found")
        if await self.repository.get_plan_version(db, plan_version_id) is None:
            raise AssessmentApplicationError(404, "plan_version_not_found")

    async def _persist_submission(
        self,
        db: AsyncSession,
        *,
        student_id: str,
        plan_version_id: str,
        results: JsonObject,
        diagnostic_id: str | None,
    ) -> ExitTicketSubmission:
        diagnostic_id = diagnostic_id or new_public_id(PublicIdPrefix.DIAGNOSTIC)
        if await self.repository.get_submission_by_diagnostic_id(db, diagnostic_id) is not None:
            raise AssessmentApplicationError(409, "diagnostic_exists")
        submission = ExitTicketSubmission(
            diagnostic_id=diagnostic_id,
            student_id=student_id,
            plan_version_id=plan_version_id,
            results_json=results,
            created_at=datetime.now(timezone.utc),
        )
        return await self.repository.save_submission(db, submission)

    @staticmethod
    def _questions_from_session_plan(
        plan_version_id: str, session_plan: JsonObject
    ) -> ExitAssessmentQuestionsResponse:
        objectives_meta = {
            str(obj.get("lesson_objective_id")): obj
            for obj in session_plan.get("lesson_plan_objectives", [])
            if isinstance(obj, dict) and obj.get("lesson_objective_id")
        }
        items_by_objective: dict[str, list[JsonObject]] = {oid: [] for oid in objectives_meta}
        for step in session_plan.get("steps", []):
            if not isinstance(step, dict):
                continue
            step_objective = step.get("lesson_objective_id")
            for block in step.get("blocks", []):
                if not isinstance(block, dict) or block.get("type") not in _PRACTICE_BLOCK_TYPES:
                    continue
                objective_id = block.get("lesson_objective_id") or step_objective
                if objective_id not in items_by_objective:
                    continue
                items_by_objective[objective_id].append(
                    {
                        "item_id": block.get("id"),
                        "type": block.get("type"),
                        "question": block.get("question") or block.get("problem"),
                    }
                )

        objectives = [
            ExitAssessmentObjectiveQuestions(
                lesson_objective_id=oid,
                objective_text=objectives_meta[oid].get("objective_text"),
                items=items,
            )
            for oid, items in items_by_objective.items()
        ]
        return ExitAssessmentQuestionsResponse(
            plan_version_id=plan_version_id,
            subject=session_plan.get("subject"),
            topic=session_plan.get("topic"),
            subtopic=session_plan.get("subtopic"),
            objectives=objectives,
        )
