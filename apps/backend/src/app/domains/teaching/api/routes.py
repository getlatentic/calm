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
from app.domains.teaching.schemas import ClassLearnersResponse, TeachingWorkspaceResponse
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
