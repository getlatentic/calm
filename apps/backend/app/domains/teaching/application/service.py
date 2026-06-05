from __future__ import annotations

from typing import cast

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.teaching.domain import canonical_term_sort_key
from app.domains.teaching.infrastructure.repository import TeachingRepository
from app.domains.teaching.schemas import TeachingWorkspaceResponse
from app.domains.users.application import UserApplicationService
from app.shared.json_types import JsonObject


class TeachingWorkspaceApplicationService:
    def __init__(
        self,
        users: UserApplicationService | None = None,
        repository: TeachingRepository | None = None,
    ) -> None:
        self.users = users or UserApplicationService()
        self.repository = repository or TeachingRepository()

    async def list_workspaces(
        self,
        *,
        db: AsyncSession,
        teacher_code: str | None,
    ) -> list[TeachingWorkspaceResponse]:
        # No identity → no workspaces. Do NOT fall back to a privileged default
        # identity (the old `code|uncle-tosin` default leaked the researcher's
        # workspaces to any unauthenticated caller).
        if not teacher_code:
            return []

        teacher = await self.users.get_teacher_by_auth_id(db=db, auth_id=f"code|{teacher_code}")
        if not teacher:
            return []

        workspaces = await self.repository.list_workspaces_for_teacher(
            db,
            teacher.id,
            canonical_only=True,
        )
        responses = [
            TeachingWorkspaceResponse(
                id=workspace.id,
                course_id=workspace.term_class_subject.course_id,
                term_class_subject_id=workspace.term_class_subject.id,
                class_id=(
                    workspace.term_class_subject.classroom.id
                    if workspace.term_class_subject.classroom
                    else None
                ),
                class_name=(
                    workspace.term_class_subject.classroom.name
                    if workspace.term_class_subject.classroom
                    else None
                ),
                school_id=(
                    workspace.term_class_subject.classroom.school.id
                    if workspace.term_class_subject.classroom
                    and workspace.term_class_subject.classroom.school
                    else None
                ),
                school_name=(
                    workspace.term_class_subject.classroom.school.name
                    if workspace.term_class_subject.classroom
                    and workspace.term_class_subject.classroom.school
                    else None
                ),
                name=(
                    f"{workspace.term_class_subject.course.name} - "
                    f"{workspace.term_class_subject.term}"
                ),
                subject_name=workspace.term_class_subject.course.subject.name,
                subject_code=workspace.term_class_subject.course.subject.code,
                grade_level=workspace.term_class_subject.course.grade_level.name,
                term=workspace.term_class_subject.term,
                is_primary=workspace.is_primary,
                teacher_id=str(workspace.teacher_id),
                settings=_settings_json(workspace.settings),
                created_at=workspace.created_at,
            )
            for workspace in workspaces
            if workspace.term_class_subject and workspace.term_class_subject.course
        ]
        return sorted(
            responses,
            key=lambda workspace: (
                0 if workspace.is_primary else 1,
                canonical_term_sort_key(workspace.term),
                workspace.name,
            ),
        )


def _settings_json(value: object) -> JsonObject | None:
    if not isinstance(value, dict):
        return None
    return cast(JsonObject, value)
