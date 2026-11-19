"""Signing in with Google: who gets in, what a new teacher is given, and how a session ends."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from datetime import timedelta

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.school.application.own_class_provisioning import TemplateClassMissingError
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models import SchoolMember
from app.domains.school.models.core import GradeLevel, Subject
from app.domains.school.models.structure import Class, Course, School
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.domain import CANONICAL_GRADE_NAME, CANONICAL_SCHOOL_CODE
from app.domains.teaching.models import TeacherWorkspace
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork
from app.domains.users.api import sign_in_routes
from app.domains.users.application import google_sign_in
from app.domains.users.application.google_sign_in import SignedIn, sign_in_with_google, sign_out
from app.domains.users.application.sign_in_accounts import GoogleIdentity
from app.domains.users.infrastructure.firebase_tokens import InvalidGoogleTokenError
from app.domains.users.infrastructure.sign_in_store import SqlAlchemySignInAccounts
from app.domains.users.models import SignInSession, User
from app.shared.auth import ROLE_ANONYMOUS, actor_for_session
from app.shared.time import utc_now

ADA = GoogleIdentity(uid="google-ada", email="ada@example.org", name="Ada Obi")


async def _sign_in(db: AsyncSession) -> SignedIn:
    return await sign_in_with_google(db, SqlAlchemySignInAccounts(db), ADA)


@pytest.fixture(autouse=True)
def grants(monkeypatch: pytest.MonkeyPatch) -> list[tuple[uuid.UUID, str]]:
    granted: list[tuple[uuid.UUID, str]] = []

    async def grant(*, user_id: uuid.UUID, user_role: str) -> None:
        granted.append((user_id, user_role))

    monkeypatch.setattr(google_sign_in, "grant_role_to_user", grant)
    return granted


async def _template(db: AsyncSession) -> None:
    grade = GradeLevel(name="JSS1", sequence=1)
    subject = Subject(name="Mathematics", code="MATH", category="Science")
    db.add_all([grade, subject])
    await db.flush()
    course = Course(name="JSS1 Mathematics", subject_id=subject.id, grade_level_id=grade.id)
    school = School(name="Research School", code=CANONICAL_SCHOOL_CODE, current_term="First Term")
    db.add_all([course, school])
    await db.flush()
    classroom = Class(name=CANONICAL_GRADE_NAME, school_id=school.id, grade_level_id=grade.id)
    db.add(classroom)
    await db.flush()
    for term, weeks in (("First Term", 2), ("Second Term", 1)):
        tcs = TermClassSubject(
            course_id=course.id, class_id=classroom.id, term=term, year="2024/2025"
        )
        tcs.weeks = [
            SchemeOfWork(
                week_number=week,
                title=f"{term} week {week}",
                objectives={"goals": [f"goal {week}"]},
                lesson_periods=[
                    LessonPeriod(period_number=1, title=f"Lesson {week}.1"),
                    LessonPeriod(period_number=2, title=f"Lesson {week}.2"),
                ],
            )
            for week in range(1, weeks + 1)
        ]
        db.add(tcs)
    await db.commit()


async def _weeks_of(db: AsyncSession, workspace: TeacherWorkspace) -> list[tuple[str, int, list]]:
    tcs = await db.get(TermClassSubject, workspace.term_class_subject_id)
    weeks = list(
        await db.scalars(
            select(SchemeOfWork)
            .where(SchemeOfWork.term_class_subject_id == tcs.id)
            .order_by(SchemeOfWork.week_number)
        )
    )
    result = []
    for week in weeks:
        periods = list(
            await db.scalars(
                select(LessonPeriod.title)
                .where(LessonPeriod.scheme_of_work_id == week.id)
                .order_by(LessonPeriod.period_number)
            )
        )
        result.append((tcs.term, week.week_number, periods))
    return result


@pytest.mark.asyncio
async def test_a_new_person_becomes_a_teacher_with_a_copy_of_the_jss1_class(
    db: AsyncSession, grants: list
) -> None:
    await _template(db)

    signed_in = await _sign_in(db)

    user = await db.get(User, signed_in.user_id)
    assert signed_in.created and user.role == "teacher" and user.auth_id == "google|google-ada"
    assert grants == [(user.id, "teacher")]
    workspaces = list(
        await db.scalars(select(TeacherWorkspace).where(TeacherWorkspace.teacher_id == user.id))
    )
    assert len(workspaces) == 2
    primary = [w for w in workspaces if w.is_primary]
    assert len(primary) == 1
    weeks = sorted([row for w in workspaces for row in await _weeks_of(db, w)])
    assert weeks == [
        ("First Term", 1, ["Lesson 1.1", "Lesson 1.2"]),
        ("First Term", 2, ["Lesson 2.1", "Lesson 2.2"]),
        ("Second Term", 1, ["Lesson 1.1", "Lesson 1.2"]),
    ]
    own_class = await db.get(
        Class, (await db.get(TermClassSubject, primary[0].term_class_subject_id)).class_id
    )
    own_school = await db.get(School, own_class.school_id)
    assert own_class.name == "JSS1"
    assert own_school.name.startswith("Ada Obi's classes")
    assert own_school.code.startswith("T-")
    members = list(
        await db.scalars(select(SchoolMember).where(SchoolMember.school_id == own_school.id))
    )
    assert [(m.user_id, m.role) for m in members] == [(user.id, WorkspaceRole.OWNER)]
    actor = await actor_for_session(db, signed_in.session_token)
    assert (actor.role, actor.teacher_id) == ("teacher", user.id)


@pytest.mark.asyncio
async def test_signing_in_again_reaches_the_same_account_and_keeps_both_sessions(
    db: AsyncSession,
) -> None:
    await _template(db)
    first = await _sign_in(db)

    second = await _sign_in(db)

    assert not second.created and second.user_id == first.user_id
    assert second.session_token != first.session_token
    schools = list(await db.scalars(select(School)))
    assert len(schools) == 2
    for token in (first.session_token, second.session_token):
        assert (await actor_for_session(db, token)).teacher_id == first.user_id


@pytest.mark.asyncio
async def test_a_verified_email_that_already_has_an_account_signs_in_to_it(
    db: AsyncSession,
) -> None:
    await _template(db)
    researcher = User(
        auth_id="code|researcher", email="ada@example.org", full_name="Ada", role="research_manager"
    )
    db.add(researcher)
    await db.commit()

    signed_in = await _sign_in(db)

    assert not signed_in.created and signed_in.user_id == researcher.id
    assert (await actor_for_session(db, signed_in.session_token)).role == "research_manager"
    assert len(list(await db.scalars(select(School)))) == 1


@pytest.mark.asyncio
async def test_a_session_ends_when_signed_out_or_expired(db: AsyncSession) -> None:
    await _template(db)
    out = await _sign_in(db)
    old = await _sign_in(db)

    await sign_out(db, SqlAlchemySignInAccounts(db), out.session_token)
    await db.execute(
        update(SignInSession)
        .where(SignInSession.user_id == old.user_id)
        .values(expires_at=utc_now() - timedelta(minutes=1))
    )
    await db.commit()

    assert (await actor_for_session(db, out.session_token)).role == ROLE_ANONYMOUS
    assert (await actor_for_session(db, old.session_token)).role == ROLE_ANONYMOUS


@pytest.mark.asyncio
async def test_no_account_is_left_behind_when_the_curriculum_is_not_seeded(
    db: AsyncSession,
) -> None:
    with pytest.raises(TemplateClassMissingError):
        await _sign_in(db)

    assert list(await db.scalars(select(User))) == []


@pytest_asyncio.fixture
async def client(db: AsyncSession, monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[AsyncClient]:
    from app.main import app

    async def verify(token: str) -> GoogleIdentity:
        if token != "a-good-firebase-id-token":
            raise InvalidGoogleTokenError("bad")
        return ADA

    monkeypatch.setattr(sign_in_routes, "verify_google_token", verify)
    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http
    finally:
        app.dependency_overrides.pop(get_db, None)


@pytest.mark.asyncio
async def test_the_session_from_google_sign_in_identifies_the_caller(
    db: AsyncSession, client: AsyncClient
) -> None:
    await _template(db)

    signed_in = await client.post("/auth/google", json={"id_token": "a-good-firebase-id-token"})
    body = signed_in.json()
    bearer = {"Authorization": f"Bearer {body['session_token']}"}
    me = await client.get("/auth/me", headers=bearer)
    out = await client.post("/auth/sign-out", headers=bearer)
    after = await client.get("/auth/me", headers=bearer)

    assert signed_in.status_code == 200 and body["role"] == "teacher" and body["new_account"]
    assert me.json()["role"] == "teacher" and me.json()["email"] == "ada@example.org"
    assert out.status_code == 204
    assert after.json()["role"] == ROLE_ANONYMOUS


@pytest.mark.asyncio
async def test_a_google_sign_in_that_does_not_check_out_is_refused(client: AsyncClient) -> None:
    refused = await client.post("/auth/google", json={"id_token": "a-forged-firebase-id-token"})

    assert refused.status_code == 401
