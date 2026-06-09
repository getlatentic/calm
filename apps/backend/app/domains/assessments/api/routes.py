"""Assessment / exit-ticket submission routes."""

from __future__ import annotations

from typing import TYPE_CHECKING, NoReturn

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db

if TYPE_CHECKING:
    from app.domains.assessments.models import ExitTicketSubmission
from app.domains.assessments.application.service import (
    AssessmentApplicationError,
    AssessmentApplicationService,
)
from app.domains.assessments.schemas import (
    ExitAssessmentQuestionsResponse,
    ExitAssessmentSubmitRequest,
    ExitTicketSubmissionCreateRequest,
    ExitTicketSubmissionResponse,
    GenerateDiagnosticResponse,
)
from app.domains.learners.infrastructure.repository import LearnerRepository
from app.shared.auth import Actor
from app.shared.authz import requires

router = APIRouter(prefix="/assessments", tags=["assessments"])


def _raise_http_error(error: AssessmentApplicationError) -> NoReturn:
    raise HTTPException(status_code=error.status_code, detail=error.detail)


async def _student_id_for_actor(actor: Actor, db: AsyncSession) -> str:
    """Resolve the authenticated student's public ``student_id`` from the actor.

    Researchers (the global wildcard) can pass through but have no student
    profile bound; callers who need to act as a synthetic student do that via
    the offline scripts, not the live HTTP route.
    """
    if actor.teacher_id is None:
        raise HTTPException(status_code=401, detail="not_authenticated")
    learner = await LearnerRepository().get_learner_by_user_id(db, actor.teacher_id)
    if learner is None:
        raise HTTPException(
            status_code=403, detail="no_student_identity_bound_to_this_user"
        )
    return learner.student_id


def _submission_response(submission: ExitTicketSubmission) -> ExitTicketSubmissionResponse:
    return ExitTicketSubmissionResponse(
        diagnostic_id=submission.diagnostic_id,
        student_id=submission.student_id,
        plan_version_id=submission.plan_version_id,
        created_at=submission.created_at,
    )


@router.post("/exit-ticket-submissions", response_model=ExitTicketSubmissionResponse)
async def create_exit_ticket_submission(
    payload: ExitTicketSubmissionCreateRequest,
    db: AsyncSession = Depends(get_db),
    actor: Actor = Depends(requires(obj="submission:*", act="create")),
) -> ExitTicketSubmissionResponse:
    """Submit raw exit-ticket results.

    The body's ``student_id`` is ignored — identity is the authenticated actor's
    student profile (callers can no longer claim to be someone else).
    """
    actor_student_id = await _student_id_for_actor(actor, db)
    payload = payload.model_copy(update={"student_id": actor_student_id})
    service = AssessmentApplicationService()
    try:
        submission = await service.create_exit_ticket_submission(db=db, payload=payload)
    except AssessmentApplicationError as error:
        _raise_http_error(error)
    return _submission_response(submission)


@router.get(
    "/exit-assessment/submissions",
    response_model=list[ExitTicketSubmissionResponse],
)
async def list_exit_assessment_submissions(
    db: AsyncSession = Depends(get_db),
    actor: Actor = Depends(requires(obj="submission:*", act="read")),
) -> list[ExitTicketSubmissionResponse]:
    """List your own exit-assessment submissions (drives per-lesson status)."""
    student_id = await _student_id_for_actor(actor, db)
    service = AssessmentApplicationService()
    submissions = await service.list_student_submissions(db=db, student_id=student_id)
    return [_submission_response(submission) for submission in submissions]


@router.post(
    "/exit-assessment/{plan_version_id}/generate",
    response_model=GenerateDiagnosticResponse,
)
async def generate_exit_assessment(
    plan_version_id: str,
    item_count: int = 2,
    db: AsyncSession = Depends(get_db),
) -> GenerateDiagnosticResponse:
    """Generate + persist the MCQ diagnostic (tagged distractors) for a lesson."""
    service = AssessmentApplicationService()
    try:
        written = await service.generate_diagnostic(
            db=db, plan_version_id=plan_version_id, item_count=item_count
        )
    except AssessmentApplicationError as error:
        _raise_http_error(error)
    return GenerateDiagnosticResponse(plan_version_id=plan_version_id, items_written=written)


@router.get(
    "/exit-assessment/{plan_version_id}/questions",
    response_model=ExitAssessmentQuestionsResponse,
)
async def get_exit_assessment_questions(
    plan_version_id: str,
    db: AsyncSession = Depends(get_db),
) -> ExitAssessmentQuestionsResponse:
    """Per-objective assessment items for a lesson (student-facing, no answers)."""
    service = AssessmentApplicationService()
    try:
        return await service.get_exit_assessment_questions(db=db, plan_version_id=plan_version_id)
    except AssessmentApplicationError as error:
        _raise_http_error(error)


@router.post("/exit-assessment", response_model=ExitTicketSubmissionResponse)
async def submit_exit_assessment(
    payload: ExitAssessmentSubmitRequest,
    db: AsyncSession = Depends(get_db),
    actor: Actor = Depends(requires(obj="submission:*", act="create")),
) -> ExitTicketSubmissionResponse:
    """Submit graded responses; server scores them into the diagnostic.

    The body's ``student_id`` is ignored — identity is the authenticated actor's
    student profile. The objective-indexed diagnostic personalises the
    per-student review pack.
    """
    actor_student_id = await _student_id_for_actor(actor, db)
    payload = payload.model_copy(update={"student_id": actor_student_id})
    service = AssessmentApplicationService()
    try:
        submission = await service.submit_exit_assessment(db=db, payload=payload)
    except AssessmentApplicationError as error:
        _raise_http_error(error)
    return _submission_response(submission)
