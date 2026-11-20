"""Classes set up from the template school's curricula, in the database."""

from __future__ import annotations

import uuid

from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.domains.school.application.class_setup_ports import ClassRecord, Curriculum
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.domain.term_of_year import TermDates
from app.domains.school.models import (
    Class,
    Course,
    GradeLevel,
    School,
    SchoolMember,
    Subject,
    Term,
    TermClassSubject,
)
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
        courses = await self._db.execute(
            select(Course.id, Course.name, Course.grade_level_id, GradeLevel.name, Subject.name)
            .join(GradeLevel, GradeLevel.id == Course.grade_level_id)
            .join(Subject, Subject.id == Course.subject_id)
            .where(Course.id.in_(whole_year))
        )
        ordered = tuple(sorted(taught, key=_term_key))
        return sorted(
            (
                Curriculum(course, name, ordered, grade_id, grade, subject)
                for course, name, grade_id, grade, subject in courses.tuples()
            ),
            key=lambda curriculum: curriculum.name,
        )

    async def terms(self) -> list[TermDates]:
        rows = await self._db.execute(select(Term.name, Term.start_date, Term.end_date))
        return [TermDates(name, starts, ends) for name, starts, ends in rows.tuples()]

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

    async def class_in(self, school_id: uuid.UUID, class_id: uuid.UUID) -> ClassRecord | None:
        classroom = await self._db.scalar(
            select(Class).where(Class.id == class_id, Class.school_id == school_id)
        )
        if classroom is None:
            return None
        courses = await self._db.scalars(
            select(TermClassSubject.course_id).where(TermClassSubject.class_id == class_id)
        )
        return ClassRecord(
            classroom.id, classroom.name, classroom.grade_level_id, frozenset(courses)
        )

    async def add_class(
        self, *, school_id: uuid.UUID, name: str, grade_level_id: uuid.UUID
    ) -> uuid.UUID:
        classroom = Class(name=name, school_id=school_id, grade_level_id=grade_level_id)
        self._db.add(classroom)
        await self._db.flush()
        return classroom.id

    async def add_subject(
        self,
        *,
        class_id: uuid.UUID,
        curriculum: Curriculum,
        current_term: str,
        teacher: uuid.UUID,
    ) -> uuid.UUID:
        classroom = await self._db.get(Class, class_id)
        if classroom is None:
            raise LookupError(f"there is no class {class_id}")
        await self._db.execute(
            update(TeacherWorkspace)
            .where(TeacherWorkspace.teacher_id == teacher)
            .values(is_primary=False)
        )
        opened: uuid.UUID | None = None
        for template in await self._template_terms():
            if template.course_id != curriculum.course_id:
                continue
            copied = _copy(template, classroom)
            self._db.add(copied)
            await self._db.flush()
            primary = template.term == current_term
            workspace = TeacherWorkspace(
                teacher_id=teacher, term_class_subject_id=copied.id, is_primary=primary
            )
            self._db.add(workspace)
            await self._db.flush()
            if primary:
                opened = workspace.id
        if opened is None:
            raise LookupError(f"{curriculum.name} has no {current_term} to open")
        return opened

    async def rename_class(self, class_id: uuid.UUID, name: str) -> None:
        await self._db.execute(update(Class).where(Class.id == class_id).values(name=name))

    async def set_current_term(self, school_id: uuid.UUID, term: str) -> None:
        school = await self._db.get(School, school_id)
        if school is not None:
            school.current_term = term
        await self._db.flush()

    async def commit(self) -> None:
        await self._db.commit()

    async def rollback(self) -> None:
        await self._db.rollback()
