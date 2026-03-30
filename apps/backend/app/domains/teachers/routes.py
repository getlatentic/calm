"""Teacher workspace routes."""
from __future__ import annotations

from fastapi import APIRouter, Depends, Header
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.school.schemas import WorkspaceResponse
from app.domains.school.services.teacher_service import TeacherService

router = APIRouter(prefix="/teachers", tags=["teachers"])


@router.get("/workspaces", response_model=list[WorkspaceResponse])
async def list_teacher_workspaces(
    x_teacher_code: str | None = Header(default=None, alias="x-teacher-code"),
    db: AsyncSession = Depends(get_db),
) -> list[WorkspaceResponse]:
    if x_teacher_code:
        auth_id = f"code|{x_teacher_code}"
    else:
        auth_id = "auth0|synthetic-teacher-1"

    service = TeacherService()

    teacher = await service.get_teacher_by_auth(db, auth_id)
    if not teacher:
        return []

    workspaces = await service.get_workspaces_for_teacher(db, teacher.id)
    response = []
    for ws in workspaces:
        tcs = ws.term_class_subject
        course = tcs.course if tcs else None
        c_name = course.name if course else "Unknown Course"
        sub_name = course.subject.name if course and course.subject else None
        sub_code = course.subject.code if course and course.subject else None
        grade = course.grade_level.name if course and course.grade_level else None

        response.append(
            WorkspaceResponse(
                id=ws.id,
                course_id=tcs.course_id,
                term_class_subject_id=tcs.id,
                name=f"{c_name} - {tcs.term}",
                subject_name=sub_name,
                subject_code=sub_code,
                grade_level=grade,
                term=tcs.term,
                is_primary=ws.is_primary,
                teacher_id=str(ws.teacher_id),
                settings=ws.settings,
                created_at=ws.created_at,
            )
        )
    return response
