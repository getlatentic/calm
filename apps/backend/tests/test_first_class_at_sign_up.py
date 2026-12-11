"""A new teacher's class is set up at sign-up when no question has more than one answer."""

from __future__ import annotations

import uuid
from datetime import UTC, date, datetime

import pytest
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.infrastructure.class_setup_store import SqlAlchemyClassSetup
from app.domains.school.models import SchoolMember
from app.domains.school.models.structure import Class
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import TeacherWorkspace
from app.domains.users.application import google_sign_in, new_teacher
from app.domains.users.application.google_sign_in import (
    hand_off_google_sign_in,
    open_handed_off_session,
)
from app.domains.users.application.sign_in_accounts import GoogleIdentity
from app.domains.users.infrastructure.sign_in_store import SqlAlchemySignInAccounts
from tests.template_curricula import add_template_curricula

pytestmark = pytest.mark.asyncio

ADA = GoogleIdentity(uid="google-ada", email="ada@example.org", name="Ada Obi")


@pytest.fixture(autouse=True)
def _no_role_grants(monkeypatch: pytest.MonkeyPatch) -> None:
    async def grant(*, user_id: uuid.UUID, user_role: str) -> None:
        return None

    monkeypatch.setattr(google_sign_in, "grant_role_to_user", grant)
    monkeypatch.setattr(new_teacher, "grant_role_to_user", grant)


def _on(monkeypatch: pytest.MonkeyPatch, day: date) -> None:
    monkeypatch.setattr(
        new_teacher, "utc_now", lambda: datetime(day.year, day.month, day.day, tzinfo=UTC)
    )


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
    await add_template_curricula(db, "Mathematics")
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
    await add_template_curricula(db, "Mathematics", "Basic Science")
    _on(monkeypatch, date(2026, 11, 20))

    user_id = await _sign_up(db)

    assert await _own_classes(db, user_id) == []
