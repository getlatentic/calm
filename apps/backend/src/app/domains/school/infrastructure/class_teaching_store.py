"""Who teaches each class subject, as the assigned rows of ``teacher_workspaces``."""

from __future__ import annotations

import uuid
from collections import defaultdict

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.application.class_teaching_ports import (
    ClassSubject,
    SubjectTeacher,
    WorkspaceClass,
)
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models import (
    Class,
    Course,
    GradeLevel,
    SchoolMember,
    Subject,
    TermClassSubject,
)
from app.domains.teaching.models import TeacherWorkspace
from app.domains.users.models import User


class SqlAlchemyClassTeaching:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def role_of(self, school_id: uuid.UUID, user_id: uuid.UUID) -> WorkspaceRole | None:
        role: WorkspaceRole | None = await self._db.scalar(
            select(SchoolMember.role).where(
                SchoolMember.school_id == school_id, SchoolMember.user_id == user_id
            )
        )
        return role

    async def classes(self, school_id: uuid.UUID) -> list[WorkspaceClass]:
        subjects = await self._db.execute(
            select(
                Class.id,
                Class.name,
                Class.grade_level_id,
                GradeLevel.name,
                Course.id,
                Course.name,
                Subject.name,
            )
            .join(TermClassSubject, TermClassSubject.class_id == Class.id)
            .join(Course, Course.id == TermClassSubject.course_id)
            # A class takes only its own grade's courses, so the course names the class's grade.
            .join(GradeLevel, GradeLevel.id == Course.grade_level_id)
            .join(Subject, Subject.id == Course.subject_id)
            .where(Class.school_id == school_id)
            .distinct()
        )
        teachers = await self._db.execute(
            select(Class.id, TermClassSubject.course_id, User.id, User.full_name, User.email)
            .join(TermClassSubject, TermClassSubject.class_id == Class.id)
            .join(
                TeacherWorkspace,
                TeacherWorkspace.term_class_subject_id == TermClassSubject.id,
            )
            .join(User, User.id == TeacherWorkspace.teacher_id)
            .join(
                SchoolMember,
                (SchoolMember.user_id == User.id) & (SchoolMember.school_id == school_id),
            )
            .where(Class.school_id == school_id, TeacherWorkspace.assigned.is_(True))
            .distinct()
        )
        taught: dict[tuple[uuid.UUID, uuid.UUID], dict[uuid.UUID, str]] = defaultdict(dict)
        for class_id, course_id, user_id, name, email in teachers.tuples():
            taught[(class_id, course_id)][user_id] = name or email or ""
        by_class: dict[uuid.UUID, tuple[str, uuid.UUID, str, list[ClassSubject]]] = {}
        for row in subjects.tuples():
            class_id, class_name, grade_id, grade, course_id, course_name, subject_name = row
            names = taught[(class_id, course_id)]
            subject = ClassSubject(
                course_id,
                course_name,
                subject_name,
                tuple(SubjectTeacher(u, n) for u, n in sorted(names.items(), key=lambda t: t[1])),
            )
            by_class.setdefault(class_id, (class_name, grade_id, grade, []))[3].append(subject)
        return sorted(
            (
                WorkspaceClass(
                    cid, name, grade_id, grade, tuple(sorted(subs, key=lambda s: s.name))
                )
                for cid, (name, grade_id, grade, subs) in by_class.items()
            ),
            key=lambda c: c.name,
        )

    async def set_teaching(
        self, *, class_id: uuid.UUID, course_id: uuid.UUID, user_id: uuid.UUID, teaches: bool
    ) -> None:
        offerings = list(
            await self._db.scalars(
                select(TermClassSubject.id).where(
                    TermClassSubject.class_id == class_id, TermClassSubject.course_id == course_id
                )
            )
        )
        held = {
            row.term_class_subject_id: row
            for row in await self._db.scalars(
                select(TeacherWorkspace).where(
                    TeacherWorkspace.teacher_id == user_id,
                    TeacherWorkspace.term_class_subject_id.in_(offerings),
                )
            )
        }
        for offering in offerings:
            row = held.get(offering)
            if row is not None:
                row.assigned = teaches
            elif teaches:
                self._db.add(TeacherWorkspace(teacher_id=user_id, term_class_subject_id=offering))
        await self._db.flush()

    async def commit(self) -> None:
        await self._db.commit()

    async def rollback(self) -> None:
        await self._db.rollback()
