"""Give a teacher who signed up a class of their own, ready to teach from.

The class is a copy of the seeded template class (JSS1 Mathematics): the same terms, the same
scheme of work week by week, and the same lessons in each week. It sits in a school of the
teacher's own, so their class, learners and materials stay apart from every other teacher's.
"""

from __future__ import annotations

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.domains.school.models.structure import Class, School
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.domain import (
    CANONICAL_GRADE_NAME,
    CANONICAL_SCHOOL_CODE,
    OWN_SCHOOL_CODE_PREFIX,
)
from app.domains.teaching.models import TeacherWorkspace
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork
from app.domains.users.models import User

#: The term a new teacher opens first.
FIRST_TERM = "First Term"


class TemplateClassMissingError(RuntimeError):
    """The seeded class a new teacher's class is copied from is not in the database."""


async def _template(db: AsyncSession) -> tuple[School, Class, list[TermClassSubject]]:
    school = await db.scalar(select(School).where(School.code == CANONICAL_SCHOOL_CODE))
    classroom = (
        await db.scalar(
            select(Class).where(Class.school_id == school.id, Class.name == CANONICAL_GRADE_NAME)
        )
        if school
        else None
    )
    if school is None or classroom is None:
        raise TemplateClassMissingError(
            "the curriculum is not seeded: run scripts/seed_all.py before teachers sign up"
        )
    terms = list(
        await db.scalars(
            select(TermClassSubject)
            .where(TermClassSubject.class_id == classroom.id)
            .options(selectinload(TermClassSubject.weeks).selectinload(SchemeOfWork.lesson_periods))
            .order_by(TermClassSubject.term)
        )
    )
    return school, classroom, terms


def _own_school(teacher: User, template: School) -> School:
    tag = teacher.id.hex[:8]
    name = f"{teacher.full_name or teacher.email.split('@')[0]}'s classes"[:118]
    return School(
        name=f"{name} ({tag})",
        code=f"{OWN_SCHOOL_CODE_PREFIX}{teacher.id.hex[:16]}",
        default_academic_year=template.default_academic_year,
        current_term=template.current_term,
    )


def _copy_term(term: TermClassSubject, classroom: Class) -> TermClassSubject:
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


async def provision_own_class(db: AsyncSession, teacher: User) -> list[TeacherWorkspace]:
    """A school, a class and a workspace per term for ``teacher``, flushed, not committed."""
    template_school, template_class, terms = await _template(db)
    school = _own_school(teacher, template_school)
    db.add(school)
    await db.flush()
    classroom = Class(
        name=template_class.name,
        school_id=school.id,
        grade_level_id=template_class.grade_level_id,
    )
    db.add(classroom)
    await db.flush()
    workspaces = []
    for term in terms:
        copied = _copy_term(term, classroom)
        db.add(copied)
        await db.flush()
        workspace = TeacherWorkspace(
            teacher_id=teacher.id,
            term_class_subject_id=copied.id,
            is_primary=term.term == FIRST_TERM,
        )
        db.add(workspace)
        workspaces.append(workspace)
    await db.flush()
    return workspaces
