"""The template school's curricula and the calendar that a new teacher's class is set up from."""

from __future__ import annotations

from datetime import date

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.models.core import AcademicYear, GradeLevel, Subject, Term
from app.domains.school.models.structure import Class, Course, School
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.domain import CANONICAL_SCHOOL_CODE
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork


async def _calendar(db: AsyncSession) -> None:
    year = AcademicYear(name="2024/2025", start_date=date(2024, 9, 1), end_date=date(2025, 7, 31))
    db.add(year)
    await db.flush()
    db.add_all(
        [
            Term(
                name="First Term",
                academic_year_id=year.id,
                start_date=date(2024, 9, 16),
                end_date=date(2024, 12, 13),
            ),
            Term(
                name="Second Term",
                academic_year_id=year.id,
                start_date=date(2025, 1, 6),
                end_date=date(2025, 3, 28),
            ),
        ]
    )


async def add_template_curricula(db: AsyncSession, *subjects: str) -> None:
    """The template school teaches JSS1 each of ``subjects``, for two terms."""
    grade = GradeLevel(name="JSS1", sequence=1)
    school = School(name="Research School", code=CANONICAL_SCHOOL_CODE)
    db.add_all([grade, school])
    await db.flush()
    classroom = Class(name="JSS1", school_id=school.id, grade_level_id=grade.id)
    db.add(classroom)
    for index, name in enumerate(subjects):
        subject = Subject(name=name, code=f"S{index}", category="Science")
        db.add(subject)
        await db.flush()
        course = Course(name=f"JSS1 {name}", subject_id=subject.id, grade_level_id=grade.id)
        db.add(course)
        await db.flush()
        for term in ("First Term", "Second Term"):
            tcs = TermClassSubject(
                course_id=course.id, class_id=classroom.id, term=term, year="2026"
            )
            tcs.weeks = [
                SchemeOfWork(
                    week_number=1,
                    title=f"{term} week 1",
                    objectives={"goals": ["goal"]},
                    lesson_periods=[LessonPeriod(period_number=1, title="Lesson 1.1")],
                )
            ]
            db.add(tcs)
    await _calendar(db)
    await db.commit()
