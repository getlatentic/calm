"""Assessment / exit-ticket submission routes."""

from __future__ import annotations

from typing import NoReturn

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.assessments.application.assessment_items import (
    AssessmentError,
    AssessmentItemsService,
)
from app.domains.assessments.application.service import (
    AssessmentApplicationError,
    AssessmentApplicationService,
)
from app.domains.assessments.schemas import (
    AssessmentView,
    ExitTicketSubmissionCreateRequest,
    ExitTicketSubmissionResponse,
    GenerateItemsRequest,
    GradeAssessmentRequest,
    GradeAssessmentResponse,
)

router = APIRouter(prefix="/assessments", tags=["assessments"])


def _raise_http_error(error: AssessmentApplicationError | AssessmentError) -> NoReturn:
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


@router.post("/items/generate")
async def generate_assessment_items(
    payload: GenerateItemsRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    """Generate (once) the graded MCQ exit-ticket questions for a lesson plan."""
    service = AssessmentItemsService()
    try:
        items = await service.generate_items(
            db=db,
            plan_version_id=payload.plan_version_id,
            items_per_objective=payload.items_per_objective,
            force=payload.force,
        )
    except AssessmentError as error:
        _raise_http_error(error)
    return {"plan_version_id": payload.plan_version_id, "item_count": len(items)}


@router.get("/items", response_model=AssessmentView)
async def get_assessment(
    plan_version_id: str,
    db: AsyncSession = Depends(get_db),
) -> AssessmentView:
    """The student-facing assessment for a plan (questions + options, no answers)."""
    service = AssessmentItemsService()
    try:
        return await service.get_assessment_for_student(db=db, plan_version_id=plan_version_id)
    except AssessmentError as error:
        _raise_http_error(error)


@router.post("/grade", response_model=GradeAssessmentResponse)
async def grade_assessment(
    payload: GradeAssessmentRequest,
    db: AsyncSession = Depends(get_db),
) -> GradeAssessmentResponse:
    """Grade a student's answers -> per-objective mastery -> objective-indexed diagnostic."""
    service = AssessmentItemsService()
    try:
        return await service.grade(db=db, request=payload)
    except AssessmentError as error:
        _raise_http_error(error)
