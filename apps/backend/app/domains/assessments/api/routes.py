"""Assessment / exit-ticket submission routes."""

from __future__ import annotations

from typing import NoReturn

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.assessments.application.service import (
    AssessmentApplicationError,
    AssessmentApplicationService,
)
from app.domains.assessments.schemas import (
    ExitTicketSubmissionCreateRequest,
    ExitTicketSubmissionResponse,
)

router = APIRouter(prefix="/assessments", tags=["assessments"])


def _raise_http_error(error: AssessmentApplicationError) -> NoReturn:
    raise HTTPException(status_code=error.status_code, detail=error.detail)


@router.post("/exit-ticket-submissions", response_model=ExitTicketSubmissionResponse)
async def create_exit_ticket_submission(
    payload: ExitTicketSubmissionCreateRequest,
    db: AsyncSession = Depends(get_db),
) -> ExitTicketSubmissionResponse:
    service = AssessmentApplicationService()
    try:
        submission = await service.create_exit_ticket_submission(db=db, payload=payload)
    except AssessmentApplicationError as error:
        _raise_http_error(error)
    return ExitTicketSubmissionResponse(
        diagnostic_id=submission.diagnostic_id,
        student_id=submission.student_id,
        plan_version_id=submission.plan_version_id,
        created_at=submission.created_at,
    )
