"""Teaching workspace routes."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, Header, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.teaching.api.sequence_routes import router as sequence_router
from app.domains.teaching.application import (
    TeachingSequenceApplicationError,
    TeachingWorkspaceApplicationService,
)
from app.domains.teaching.schemas import (
    ClassLearnersResponse,
    LearnerResultsResponse,
    LessonReviewsResponse,
    TeachingWorkspaceResponse,
)
from app.shared.auth import Actor, get_actor
from app.shared.authz import enforce

router = APIRouter(prefix="/teaching", tags=["teaching"])
router.include_router(sequence_router)


@router.get("/workspaces", response_model=list[TeachingWorkspaceResponse])
async def list_teaching_workspaces(
    x_teacher_code: str | None = Header(default=None, alias="x-teacher-code"),
    db: AsyncSession = Depends(get_db),
) -> list[TeachingWorkspaceResponse]:
    service = TeachingWorkspaceApplicationService()
    return await service.list_workspaces(db=db, teacher_code=x_teacher_code)


@router.get("/workspaces/{workspace_id}/learners", response_model=ClassLearnersResponse)
async def class_learners(
    workspace_id: uuid.UUID,
    actor: Actor = Depends(get_actor),
    db: AsyncSession = Depends(get_db),
) -> ClassLearnersResponse:
    """The workspace's class, each learner with their latest class test and its band."""
    await enforce(actor, obj="learner:*", act="read", db=db, dom=f"workspace|{workspace_id}")
    try:
        return await TeachingWorkspaceApplicationService().class_learners(
            db=db, workspace_id=workspace_id
        )
    except TeachingSequenceApplicationError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail) from error


@router.get("/workspaces/{workspace_id}/lesson-reviews", response_model=LessonReviewsResponse)
async def lesson_reviews(
    workspace_id: uuid.UUID,
    actor: Actor = Depends(get_actor),
    db: AsyncSession = Depends(get_db),
) -> LessonReviewsResponse:
    """What waits for the teacher in each lesson: plans, class materials and learners' notes."""
    await enforce(actor, obj="learner:*", act="read", db=db, dom=f"workspace|{workspace_id}")
    return await TeachingWorkspaceApplicationService().lesson_reviews(
        db=db, workspace_id=workspace_id
    )


@router.get(
    "/workspaces/{workspace_id}/learners/{student_id}/results",
    response_model=LearnerResultsResponse,
)
async def learner_results(
    workspace_id: uuid.UUID,
    student_id: str,
    actor: Actor = Depends(get_actor),
    db: AsyncSession = Depends(get_db),
) -> LearnerResultsResponse:
    """One learner's class tests for the workspace's subject, and how they did per objective."""
    await enforce(actor, obj="learner:*", act="read", db=db, dom=f"workspace|{workspace_id}")
    try:
        return await TeachingWorkspaceApplicationService().learner_results(
            db=db, workspace_id=workspace_id, student_id=student_id
        )
    except TeachingSequenceApplicationError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail) from error


@router.get(
    "/workspaces/{workspace_id}/lessons/{lesson_period_id}/evidence",
    response_model=ClassLearnersResponse,
)
async def lesson_evidence(
    workspace_id: uuid.UUID,
    lesson_period_id: uuid.UUID,
    actor: Actor = Depends(get_actor),
    db: AsyncSession = Depends(get_db),
) -> ClassLearnersResponse:
    """How each learner of the class did on one lesson's class test."""
    await enforce(actor, obj="learner:*", act="read", db=db, dom=f"workspace|{workspace_id}")
    try:
        return await TeachingWorkspaceApplicationService().class_learners(
            db=db, workspace_id=workspace_id, lesson_period_id=lesson_period_id
        )
    except TeachingSequenceApplicationError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail) from error
