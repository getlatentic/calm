"""A workspace's owner sets up a class from a curriculum, opened on the term taught now.

Through the real routes and the real database; only the caller is stood in for.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.infrastructure.class_setup_store import SqlAlchemyClassSetup
from app.domains.school.models import SchoolMember
from app.domains.school.models.core import GradeLevel, Subject
from app.domains.school.models.structure import Class, Course, School
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.domain import CANONICAL_SCHOOL_CODE
from app.domains.teaching.models import TeacherWorkspace
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork
from app.domains.users.application import google_sign_in, new_teacher
from app.domains.users.application.google_sign_in import (
    hand_off_google_sign_in,
    open_handed_off_session,
)
from app.domains.users.application.sign_in_accounts import GoogleIdentity
from app.domains.users.infrastructure.sign_in_store import SqlAlchemySignInAccounts
from app.domains.users.models import User
from app.main import app
from app.shared.auth import Actor, get_actor

ADA = GoogleIdentity(uid="google-ada", email="ada@example.org", name="Ada Obi")
BISI = GoogleIdentity(uid="google-bisi", email="bisi@example.org", name="Bisi Ade")


def _weeks(term: str, count: int) -> list[SchemeOfWork]:
    return [
        SchemeOfWork(
            week_number=week,
            title=f"{term} week {week}",
            objectives={"goals": [f"goal {week}"]},
            lesson_periods=[
                LessonPeriod(period_number=1, title=f"Lesson {week}.1"),
                LessonPeriod(period_number=2, title=f"Lesson {week}.2"),
            ],
        )
        for week in range(1, count + 1)
    ]


async def _template(db: AsyncSession) -> dict[str, uuid.UUID]:
    """The template school: JSS1 Mathematics and English and JSS2 Mathematics for two terms,
    JSS1 Basic Science for only the first."""
    grade, grade2 = GradeLevel(name="JSS1", sequence=1), GradeLevel(name="JSS2", sequence=2)
    maths = Subject(name="Mathematics", code="MATH", category="Science")
    science = Subject(name="Basic Science", code="BSC", category="Science")
    english_subject = Subject(name="English", code="ENG", category="Language")
    db.add_all([grade, grade2, maths, science, english_subject])
    await db.flush()
    mathematics = Course(name="JSS1 Mathematics", subject_id=maths.id, grade_level_id=grade.id)
    basic_science = Course(
        name="JSS1 Basic Science", subject_id=science.id, grade_level_id=grade.id
    )
    english = Course(name="JSS1 English", subject_id=english_subject.id, grade_level_id=grade.id)
    jss2_maths = Course(name="JSS2 Mathematics", subject_id=maths.id, grade_level_id=grade2.id)
    school = School(name="Research School", code=CANONICAL_SCHOOL_CODE)
    db.add_all([mathematics, basic_science, english, jss2_maths, school])
    await db.flush()
    classroom = Class(name="JSS1", school_id=school.id, grade_level_id=grade.id)
    db.add(classroom)
    await db.flush()
    for course, term, weeks in (
        (mathematics, "First Term", 2),
        (mathematics, "Second Term", 1),
        (basic_science, "First Term", 1),
        (english, "First Term", 1),
        (english, "Second Term", 1),
        (jss2_maths, "First Term", 1),
        (jss2_maths, "Second Term", 1),
    ):
        tcs = TermClassSubject(course_id=course.id, class_id=classroom.id, term=term, year="2026")
        tcs.weeks = _weeks(term, weeks)
        db.add(tcs)
    await db.commit()
    return {
        "mathematics": mathematics.id,
        "basic_science": basic_science.id,
        "english": english.id,
        "jss2_maths": jss2_maths.id,
        "jss1": grade.id,
    }


def _actor(user: User) -> Actor:
    return Actor(
        role="teacher",
        auth_id=user.auth_id,
        teacher_id=user.id,
        email=user.email,
        full_name=user.full_name,
    )


@pytest.fixture(autouse=True)
def _no_role_grants(monkeypatch: pytest.MonkeyPatch) -> None:
    async def grant(*, user_id: uuid.UUID, user_role: str) -> None:
        return None

    monkeypatch.setattr(google_sign_in, "grant_role_to_user", grant)
    monkeypatch.setattr(new_teacher, "grant_role_to_user", grant)


async def _signed_up(db: AsyncSession, identity: GoogleIdentity) -> User:
    accounts = SqlAlchemySignInAccounts(db)
    code = await hand_off_google_sign_in(db, accounts, SqlAlchemyClassSetup(db), identity)
    signed_in = await open_handed_off_session(db, accounts, code)
    assert signed_in is not None
    return await db.get(User, signed_in.user_id)


@pytest_asyncio.fixture
async def world(db: AsyncSession) -> dict[str, object]:
    """Ada signs up and owns her workspace; Bisi signs up and teaches in Ada's too."""
    courses = await _template(db)
    ada = await _signed_up(db, ADA)
    bisi = await _signed_up(db, BISI)
    workspace = await db.scalar(
        select(SchoolMember.school_id).where(SchoolMember.user_id == ada.id)
    )
    db.add(SchoolMember(school_id=workspace, user_id=bisi.id, role=WorkspaceRole.TEACHER))
    await db.commit()
    return {"ada": ada, "bisi": bisi, "workspace": workspace, **courses}


@pytest_asyncio.fixture
async def client(
    db: AsyncSession, world: dict[str, object]
) -> AsyncIterator[tuple[AsyncClient, list[Actor]]]:
    caller = [_actor(world["ada"])]  # type: ignore[arg-type]

    async def _db() -> AsyncIterator[AsyncSession]:
        yield db

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_actor] = lambda: caller[0]
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http, caller
    finally:
        app.dependency_overrides.clear()


async def _set_up(http: AsyncClient, world: dict[str, object], **change: object):
    body = {"course_id": str(world["mathematics"]), "name": "JSS1 Gold", "term": "Second Term"}
    return await http.post(f"/workspaces/{world['workspace']}/classes", json=body | change)


async def _lessons(db: AsyncSession, tcs_id: uuid.UUID) -> list[tuple[int, list[str]]]:
    weeks = await db.scalars(
        select(SchemeOfWork)
        .where(SchemeOfWork.term_class_subject_id == tcs_id)
        .order_by(SchemeOfWork.week_number)
    )
    found = []
    for week in list(weeks):
        titles = await db.scalars(
            select(LessonPeriod.title)
            .where(LessonPeriod.scheme_of_work_id == week.id)
            .order_by(LessonPeriod.period_number)
        )
        found.append((week.week_number, list(titles)))
    return found


@pytest.mark.asyncio
async def test_only_a_curriculum_that_covers_the_whole_year_is_offered(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object]
) -> None:
    http, _ = client

    offered = await http.get("/curricula")

    assert offered.status_code == 200
    assert [(c["name"], c["terms"]) for c in offered.json()] == [
        ("JSS1 English", ["First Term", "Second Term"]),
        ("JSS1 Mathematics", ["First Term", "Second Term"]),
        ("JSS2 Mathematics", ["First Term", "Second Term"]),
    ]
    assert {c["name"]: c["grade_level_id"] for c in offered.json()}["JSS1 English"] == str(
        world["jss1"]
    )


@pytest.mark.asyncio
async def test_the_owner_sets_up_a_class_they_teach_opened_on_the_current_term(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object], db: AsyncSession
) -> None:
    http, caller = client

    response = await _set_up(http, world)

    assert response.status_code == 200, response.text
    opened = uuid.UUID(response.json()["teaching_workspace_id"])
    listed = (await http.get("/teaching/workspaces")).json()
    assert [(w["id"], w["term"], w["is_primary"]) for w in listed][0] == (
        str(opened),
        "Second Term",
        True,
    )
    assert {w["class_name"] for w in listed} == {"JSS1 Gold"}
    assert sorted(w["term"] for w in listed) == ["First Term", "Second Term"]
    first = next(w for w in listed if w["term"] == "First Term")
    assert await _lessons(db, uuid.UUID(first["term_class_subject_id"])) == [
        (1, ["Lesson 1.1", "Lesson 1.2"]),
        (2, ["Lesson 2.1", "Lesson 2.2"]),
    ]
    school = await db.get(School, world["workspace"])
    await db.refresh(school)
    assert school.current_term == "Second Term"

    caller[0] = _actor(world["bisi"])  # type: ignore[arg-type]
    assert (await http.get("/teaching/workspaces")).json() == [], "a member waits to be assigned"


@pytest.mark.asyncio
async def test_a_second_class_is_the_one_the_owner_opens_on(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object], db: AsyncSession
) -> None:
    http, _ = client
    await _set_up(http, world)

    second = await _set_up(http, world, name="JSS1 Silver", term="First Term")

    primaries = list(
        await db.scalars(
            select(TeacherWorkspace.id).where(
                TeacherWorkspace.teacher_id == world["ada"].id,  # type: ignore[attr-defined]
                TeacherWorkspace.is_primary.is_(True),
            )
        )
    )
    assert primaries == [uuid.UUID(second.json()["teaching_workspace_id"])]


@pytest.mark.asyncio
async def test_a_class_is_refused_for_a_teacher_a_wrong_curriculum_term_or_name(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object]
) -> None:
    http, caller = client
    assert (await _set_up(http, world)).status_code == 200

    refused = {
        "taken name": await _set_up(http, world, name="  JSS1   Gold "),
        "unknown curriculum": await _set_up(http, world, course_id=str(uuid.uuid4())),
        "part-year curriculum": await _set_up(
            http, world, course_id=str(world["basic_science"]), term="First Term", name="B"
        ),
        "term not covered": await _set_up(http, world, term="Third Term", name="C"),
        "blank name": await _set_up(http, world, name="   "),
    }
    caller[0] = _actor(world["bisi"])  # type: ignore[arg-type]
    refused["not the owner"] = await _set_up(http, world, name="D")

    assert {why: r.status_code for why, r in refused.items()} == {
        "taken name": 409,
        "unknown curriculum": 404,
        "part-year curriculum": 404,
        "term not covered": 422,
        "blank name": 422,
        "not the owner": 403,
    }


async def _add_subject(
    http: AsyncClient, world: dict[str, object], class_id: str, **change: object
):
    body = {"course_id": str(world["english"]), "term": "First Term"}
    return await http.post(
        f"/workspaces/{world['workspace']}/classes/{class_id}/subjects", json=body | change
    )


async def _class_id(http: AsyncClient, world: dict[str, object]) -> str:
    teaching = (await http.get(f"/workspaces/{world['workspace']}/teaching")).json()
    return str(teaching["classes"][0]["class_id"])


@pytest.mark.asyncio
async def test_a_class_takes_another_subject_and_the_owner_assigns_its_teacher(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object]
) -> None:
    http, caller = client
    await _set_up(http, world)
    class_id = await _class_id(http, world)

    added = await _add_subject(http, world, class_id)

    assert added.status_code == 200, added.text
    teaching = (await http.get(f"/workspaces/{world['workspace']}/teaching")).json()
    [gold] = teaching["classes"]
    assert [(s["name"], [t["name"] for t in s["teachers"]]) for s in gold["subjects"]] == [
        ("JSS1 English", ["Ada Obi"]),
        ("JSS1 Mathematics", ["Ada Obi"]),
    ]
    english = next(s for s in gold["subjects"] if s["name"] == "JSS1 English")
    bisi = world["bisi"].id  # type: ignore[attr-defined]
    teacher = (
        f"/workspaces/{world['workspace']}/classes/{class_id}"
        f"/subjects/{english['course_id']}/teachers"
    )
    await http.put(f"{teacher}/{bisi}")
    await http.delete(f"{teacher}/{world['ada'].id}")  # type: ignore[attr-defined]

    caller[0] = _actor(world["bisi"])  # type: ignore[arg-type]
    taught = (await http.get("/teaching/workspaces")).json()
    assert {(w["class_name"], w["subject_name"]) for w in taught} == {("JSS1 Gold", "English")}
    caller[0] = _actor(world["ada"])  # type: ignore[arg-type]
    mine = (await http.get("/teaching/workspaces")).json()
    assert {w["subject_name"] for w in mine} == {"Mathematics"}, "Ada no longer teaches English"


@pytest.mark.asyncio
async def test_a_subject_is_refused_twice_for_another_grade_or_by_a_teacher(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object]
) -> None:
    http, caller = client
    await _set_up(http, world)
    class_id = await _class_id(http, world)

    refused = {
        "taught already": await _add_subject(
            http, world, class_id, course_id=str(world["mathematics"])
        ),
        "another grade": await _add_subject(
            http, world, class_id, course_id=str(world["jss2_maths"])
        ),
        "no such class": await _add_subject(http, world, str(uuid.uuid4())),
    }
    caller[0] = _actor(world["bisi"])  # type: ignore[arg-type]
    refused["not the owner"] = await _add_subject(http, world, class_id)
    refused["teacher assigns"] = await http.put(
        f"/workspaces/{world['workspace']}/classes/{class_id}/subjects/"
        f"{world['mathematics']}/teachers/{world['bisi'].id}"  # type: ignore[attr-defined]
    )

    assert {why: r.status_code for why, r in refused.items()} == {
        "taught already": 409,
        "another grade": 422,
        "no such class": 404,
        "not the owner": 403,
        "teacher assigns": 403,
    }


@pytest.mark.asyncio
async def test_the_owner_renames_a_class_and_the_listing_names_grade_and_subject(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object]
) -> None:
    http, _caller = client
    await _set_up(http, world)
    class_id = await _class_id(http, world)
    path = f"/workspaces/{world['workspace']}/classes/{class_id}"

    renamed = await http.patch(path, json={"name": "  JSS1   Blue "})
    [blue] = (await http.get(f"/workspaces/{world['workspace']}/teaching")).json()["classes"]

    assert renamed.status_code == 204, renamed.text
    assert (blue["name"], blue["grade"]) == ("JSS1 Blue", "JSS1"), "spaces are tidied"
    assert [(s["name"], s["subject"]) for s in blue["subjects"]] == [
        ("JSS1 Mathematics", "Mathematics")
    ]


@pytest.mark.asyncio
async def test_only_the_owner_renames_and_never_to_a_name_taken(
    client: tuple[AsyncClient, list[Actor]], world: dict[str, object]
) -> None:
    http, caller = client
    await _set_up(http, world)
    class_id = await _class_id(http, world)
    await _set_up(http, world, name="JSS1 Blue")
    path = f"/workspaces/{world['workspace']}/classes/{class_id}"

    taken = await http.patch(path, json={"name": "JSS1 Blue"})
    caller[0] = _actor(world["bisi"])  # type: ignore[arg-type]
    refused = await http.patch(path, json={"name": "JSS1 Green"})

    assert (taken.status_code, refused.status_code) == (409, 403)
