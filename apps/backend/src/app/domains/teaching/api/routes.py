"""Teaching workspace routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.teaching.api.sequence_routes import router as sequence_router
from app.domains.teaching.application import TeachingWorkspaceApplicationService
from app.domains.teaching.schemas import TeachingWorkspaceResponse

router = APIRouter(prefix="/teaching", tags=["teaching"])
router.include_router(sequence_router)


@router.get("/workspaces", response_model=list[TeachingWorkspaceResponse])
async def list_teaching_workspaces(
    x_teacher_code: str | None = Header(default=None, alias="x-teacher-code"),
    db: AsyncSession = Depends(get_db),
) -> list[TeachingWorkspaceResponse]:
    service = TeachingWorkspaceApplicationService()
    return await service.list_workspaces(db=db, teacher_code=x_teacher_code)
