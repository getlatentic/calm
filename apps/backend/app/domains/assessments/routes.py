"""Assessment / exit-ticket submission routes."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.assessments.schemas import (
    ExitTicketSubmissionCreateRequest,
    ExitTicketSubmissionResponse,
)
from app.domains.plans.models.plans import PlanVersion
from app.domains.students.models.student import StudentProfile

router = APIRouter(prefix="/assessments", tags=["assessments"])


@router.post("/exit-ticket-submissions", response_model=ExitTicketSubmissionResponse)
async def create_exit_ticket_submission(
    payload: ExitTicketSubmissionCreateRequest,
    db: AsyncSession = Depends(get_db),
) -> ExitTicketSubmissionResponse:
    result = await db.execute(
        select(StudentProfile).filter(StudentProfile.student_id == payload.student_id)
    )
    student = result.scalars().first()
    if student is None:
        raise HTTPException(status_code=404, detail="student_not_found")

    result = await db.execute(
        select(PlanVersion).filter(PlanVersion.version_id == payload.plan_version_id)
    )
    plan_version = result.scalars().first()
    if plan_version is None:
        raise HTTPException(status_code=404, detail="plan_version_not_found")

    diagnostic_id = payload.diagnostic_id or f"DG-{uuid.uuid4().hex[:12]}"
    result = await db.execute(
        select(ExitTicketSubmission).filter(
            ExitTicketSubmission.diagnostic_id == diagnostic_id
        )
    )
    existing = result.scalars().first()
    if existing:
        raise HTTPException(status_code=409, detail="diagnostic_exists")

    submission = ExitTicketSubmission(
        diagnostic_id=diagnostic_id,
        student_id=payload.student_id,
        plan_version_id=payload.plan_version_id,
        results_json=payload.results,
        created_at=datetime.now(timezone.utc),
    )
    db.add(submission)
    await db.commit()
    await db.refresh(submission)

    return ExitTicketSubmissionResponse(
        diagnostic_id=submission.diagnostic_id,
        student_id=submission.student_id,
        plan_version_id=submission.plan_version_id,
        created_at=submission.created_at,
    )
