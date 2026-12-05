"""A new teacher's class is set up at sign-up when no question has more than one answer."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.infrastructure.class_setup_store import SqlAlchemyClassSetup
from app.domains.school.models import SchoolMember
from app.domains.school.models.core import AcademicYear, GradeLevel, Subject, Term
from app.domains.school.models.structure import Class, Course, School
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.domain import CANONICAL_SCHOOL_CODE
from app.domains.teaching.models import TeacherWorkspace
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork
from app.domains.users.application import google_sign_in
from app.domains.users.application.google_sign_in import (
    hand_off_google_sign_in,
    open_handed_off_session,
)
from app.domains.users.application.sign_in_accounts import GoogleIdentity
from app.domains.users.infrastructure.sign_in_store import SqlAlchemySignInAccounts

pytestmark = pytest.mark.asyncio

ADA = GoogleIdentity(uid="google-ada", email="ada@example.org", name="Ada Obi")


@pytest.fixture(autouse=True)
def _no_role_grants(monkeypatch: pytest.MonkeyPatch) -> None:
    async def grant(*, user_id: uuid.UUID, user_role: str) -> None:
        return None

    monkeypatch.setattr(google_sign_in, "grant_role_to_user", grant)


def _on(monkeypatch: pytest.MonkeyPatch, day: date) -> None:
    monkeypatch.setattr(
        google_sign_in, "utc_now", lambda: datetime(day.year, day.month, day.day, tzinfo=UTC)
    )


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


async def _curricula(db: AsyncSession, *subjects: str) -> None:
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


async def _sign_up(db: AsyncSession) -> uuid.UUID:
    accounts = SqlAlchemySignInAccounts(db)
    code = await hand_off_google_sign_in(db, accounts, SqlAlchemyClassSetup(db), ADA)
    signed_in = await open_handed_off_session(db, accounts, code)
    assert signed_in is not None
    return signed_in.user_id


async def _own_classes(db: AsyncSession, user_id: uuid.UUID) -> list[Class]:
    school_id = await db.scalar(
        select(SchoolMember.school_id).where(SchoolMember.user_id == user_id)
    )
    return list(await db.scalars(select(Class).where(Class.school_id == school_id)))


async def test_one_curriculum_gives_a_class_named_for_its_grade_on_todays_term(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    await _curricula(db, "Mathematics")
    _on(monkeypatch, date(2027, 2, 1))

    user_id = await _sign_up(db)

    [classroom] = await _own_classes(db, user_id)
    opened = await db.scalar(
        select(TermClassSubject.term)
        .join(TeacherWorkspace, TeacherWorkspace.term_class_subject_id == TermClassSubject.id)
        .where(TeacherWorkspace.teacher_id == user_id, TeacherWorkspace.is_primary.is_(True))
    )
    assert classroom.name == "JSS1"
    assert opened == "Second Term", "February is the second term in any year"


async def test_two_curricula_leave_the_choice_to_the_teacher(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    await _curricula(db, "Mathematics", "Basic Science")
    _on(monkeypatch, date(2026, 11, 20))

    user_id = await _sign_up(db)

    assert await _own_classes(db, user_id) == []
