"""Classes set up from the template school's curricula, in the database."""

from __future__ import annotations

import uuid

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.domains.school.application.class_setup_ports import Curriculum
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models import Class, Course, School, SchoolMember, TermClassSubject
from app.domains.teaching.domain import CANONICAL_SCHOOL_CODE
from app.domains.teaching.models import TeacherWorkspace
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork

#: The order a school year's terms are taught in; any other term name sorts after them.
TERM_ORDER = ("First Term", "Second Term", "Third Term")


def _term_key(term: str) -> tuple[int, str]:
    return (TERM_ORDER.index(term) if term in TERM_ORDER else len(TERM_ORDER), term)


def _copy(term: TermClassSubject, classroom: Class) -> TermClassSubject:
    copied = TermClassSubject(
        course_id=term.course_id, class_id=classroom.id, term=term.term, year=term.year
    )
    copied.weeks = [
        SchemeOfWork(
            week_number=week.week_number,
            title=week.title,
            objectives=week.objectives,
            lesson_periods=[
                LessonPeriod(
                    period_number=period.period_number,
                    title=period.title,
                    subtopic_id=period.subtopic_id,
                )
                for period in week.lesson_periods
            ],
        )
        for week in term.weeks
    ]
    return copied


class SqlAlchemyClassSetup:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def _template_terms(self) -> list[TermClassSubject]:
        """The template school's terms that have a scheme of work, each with its weeks."""
        terms = await self._db.scalars(
            select(TermClassSubject)
            .join(Class, Class.id == TermClassSubject.class_id)
            .join(School, School.id == Class.school_id)
            .where(School.code == CANONICAL_SCHOOL_CODE)
            .options(selectinload(TermClassSubject.weeks).selectinload(SchemeOfWork.lesson_periods))
        )
        return [term for term in terms if term.weeks]

    async def curricula(self) -> list[Curriculum]:
        terms = await self._template_terms()
        taught = {term.term for term in terms}
        by_course: dict[uuid.UUID, set[str]] = {}
        for term in terms:
            by_course.setdefault(term.course_id, set()).add(term.term)
        whole_year = [course for course, covered in by_course.items() if covered == taught]
        if not whole_year:
            return []
        named = await self._db.execute(
            select(Course.id, Course.name).where(Course.id.in_(whole_year))
        )
        names = dict(named.tuples().all())
        ordered = tuple(sorted(taught, key=_term_key))
        return sorted(
            (Curriculum(course, names.get(course, ""), ordered) for course in whole_year),
            key=lambda curriculum: curriculum.name,
        )

    async def role_of(self, school_id: uuid.UUID, user_id: uuid.UUID) -> WorkspaceRole | None:
        role: WorkspaceRole | None = await self._db.scalar(
            select(SchoolMember.role).where(
                SchoolMember.school_id == school_id, SchoolMember.user_id == user_id
            )
        )
        return role

    async def has_class(self, school_id: uuid.UUID, name: str) -> bool:
        found = await self._db.scalar(
            select(Class.id).where(Class.school_id == school_id, Class.name == name)
        )
        return found is not None

    async def add_class(
        self,
        *,
        school_id: uuid.UUID,
        curriculum: Curriculum,
        name: str,
        current_term: str,
        primary_for: uuid.UUID,
    ) -> uuid.UUID:
        course = await self._db.get(Course, curriculum.course_id)
        if course is None:
            raise LookupError(f"there is no course {curriculum.course_id}")
        classroom = Class(name=name, school_id=school_id, grade_level_id=course.grade_level_id)
        self._db.add(classroom)
        await self._db.flush()
        members = list(
            await self._db.scalars(
                select(SchoolMember.user_id).where(SchoolMember.school_id == school_id)
            )
        )
        await self._db.execute(
            update(TeacherWorkspace)
            .where(TeacherWorkspace.teacher_id == primary_for)
            .values(is_primary=False)
        )
        opened: uuid.UUID | None = None
        for template in await self._template_terms():
            if template.course_id != curriculum.course_id:
                continue
            copied = _copy(template, classroom)
            self._db.add(copied)
            await self._db.flush()
            for member in members:
                primary = member == primary_for and template.term == current_term
                workspace = TeacherWorkspace(
                    teacher_id=member, term_class_subject_id=copied.id, is_primary=primary
                )
                self._db.add(workspace)
                await self._db.flush()
                if primary:
                    opened = workspace.id
        school = await self._db.get(School, school_id)
        if school is not None:
            school.current_term = current_term
        await self._db.flush()
        if opened is None:
            raise LookupError(f"{curriculum.name} has no {current_term} to open")
        return opened

    async def commit(self) -> None:
        await self._db.commit()

    async def rollback(self) -> None:
        await self._db.rollback()
