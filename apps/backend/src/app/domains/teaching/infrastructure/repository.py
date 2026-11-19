from __future__ import annotations

import uuid
from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.domains.school.models.structure import Class, Course
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import TeacherWorkspace
from app.shared.workspace_membership import still_a_member


class TeachingRepository:
    async def list_workspaces_for_teacher(
        self, db: AsyncSession, teacher_id: uuid.UUID
    ) -> Sequence[TeacherWorkspace]:
        stmt = (
            select(TeacherWorkspace)
            .where(TeacherWorkspace.teacher_id == teacher_id, still_a_member())
            .options(
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.course)
                .joinedload(Course.subject),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.course)
                .joinedload(Course.grade_level),
                joinedload(TeacherWorkspace.term_class_subject)
                .joinedload(TermClassSubject.classroom)
                .joinedload(Class.school),
            )
            .order_by(TeacherWorkspace.created_at.desc())
        )
        result = await db.execute(stmt)
        return result.scalars().unique().all()
