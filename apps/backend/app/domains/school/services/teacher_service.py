"""Service for managing teachers and workspaces."""
import uuid
from typing import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.domains.curriculum.models.syllabus import TermClassSubject
from app.domains.school.models.structure import Course
from app.domains.school.models.teacher import Teacher, TeacherWorkspace


class TeacherService:
    """Service for teacher and workspace management."""

    async def get_teacher_by_auth(self, db: AsyncSession, auth_id: str) -> Teacher | None:
        """Get teacher by auth provider ID."""
        stmt = select(Teacher).where(Teacher.auth_id == auth_id)
        result = await db.execute(stmt)
        return result.scalars().first()

    async def create_teacher(
        self, db: AsyncSession, auth_id: str, email: str, full_name: str | None = None
    ) -> Teacher:
        """Create a new teacher profile."""
        teacher = Teacher(auth_id=auth_id, email=email, full_name=full_name)
        db.add(teacher)
        await db.commit()
        await db.refresh(teacher)
        return teacher

    async def get_workspaces_for_teacher(
        self, db: AsyncSession, teacher_id: uuid.UUID
    ) -> Sequence[TeacherWorkspace]:
        """List all workspaces for a teacher."""
        stmt = (
            select(TeacherWorkspace)
            .where(TeacherWorkspace.teacher_id == teacher_id)
            .options(
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.course)
                .joinedload(Course.subject),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.course)
                .joinedload(Course.grade_level),
            )
            .order_by(TeacherWorkspace.created_at.desc())
        )
        result = await db.execute(stmt)
        return result.scalars().unique().all()

    async def create_workspace(
        self,
        db: AsyncSession,
        teacher_id: uuid.UUID,
        term_class_subject_id: uuid.UUID,
        is_primary: bool = False,
    ) -> TeacherWorkspace:
        """Create a new workspace for a teacher."""
        workspace = TeacherWorkspace(
            teacher_id=teacher_id,
            term_class_subject_id=term_class_subject_id,
            is_primary=is_primary,
        )
        db.add(workspace)
        await db.commit()
        await db.refresh(workspace)
        return workspace
