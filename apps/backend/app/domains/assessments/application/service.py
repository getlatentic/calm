from __future__ import annotations

from dataclasses import dataclass
from datetime import datetime, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.assessments.infrastructure.repository import AssessmentRepository
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.assessments.schemas import ExitTicketSubmissionCreateRequest
from app.shared.ids import PublicIdPrefix, new_public_id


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
        if await self.repository.get_student(db, payload.student_id) is None:
            raise AssessmentApplicationError(404, "student_not_found")
        if await self.repository.get_plan_version(db, payload.plan_version_id) is None:
            raise AssessmentApplicationError(404, "plan_version_not_found")

        diagnostic_id = payload.diagnostic_id or new_public_id(PublicIdPrefix.DIAGNOSTIC)
        existing_submission = await self.repository.get_submission_by_diagnostic_id(
            db,
            diagnostic_id,
        )
        if existing_submission is not None:
            raise AssessmentApplicationError(409, "diagnostic_exists")

        submission = ExitTicketSubmission(
            diagnostic_id=diagnostic_id,
            student_id=payload.student_id,
            plan_version_id=payload.plan_version_id,
            results_json=payload.results,
            created_at=datetime.now(timezone.utc),
        )
        return await self.repository.save_submission(db, submission)
