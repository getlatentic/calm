"""A teacher of a class adds a learner, who signs in with their student ID.

The learner starts with their surname as the password and changes it before anything else;
wrong passwords in a row lock the sign-in. Through the real routes and database; only the
teacher's own sign-in and the policy store are stood in for.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass

import casbin
import pytest
import pytest_asyncio
from casbin.persist.adapters.string_adapter import StringAdapter
from fastapi import Header
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.learners.infrastructure import sign_in_store
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models import Class, Course, School, SchoolMember, TermClassSubject
from app.domains.school.models.core import GradeLevel, Subject
from app.domains.teaching.models import TeacherWorkspace
from app.domains.users.models import User
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, actor_for_credentials, get_actor
from migrations.data.casbin_policy_seed import _CAPABILITY_POLICIES

SUBMISSIONS = "/assessments/exit-assessment/submissions"


@dataclass
class _Caller:
    #: A teacher stands in as themselves; none sends the request's own credentials.
    actor: Actor | None


def _teacher(user: User) -> Actor:
    return Actor(role="teacher", auth_id=user.auth_id, teacher_id=user.id, email=user.email)


async def _person(db: AsyncSession, name: str) -> User:
    user = User(
        auth_id=f"google|{uuid.uuid4().hex}",
        email=f"{uuid.uuid4().hex[:8]}@example.org",
        full_name=name,
        role="teacher",
    )
    db.add(user)
    await db.flush()
    return user


@pytest_asyncio.fixture
async def world(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> AsyncIterator[tuple[AsyncClient, _Caller, dict[str, object]]]:
    enforcer = casbin.Enforcer(
        authz.MODEL_PATH,
        StringAdapter("\n".join(f"p, {r}, {o}, {a}, allow" for r, o, a in _CAPABILITY_POLICIES)),
    )
    enforcer.enable_auto_save(False)  # grants live in memory; the string adapter cannot save

    async def _enforcer() -> casbin.Enforcer:
        return enforcer

    async def grant(*, user_id: uuid.UUID, user_role: str) -> None:
        enforcer.add_grouping_policy(str(user_id), user_role)

    monkeypatch.setattr(authz, "get_enforcer", _enforcer)
    monkeypatch.setattr(sign_in_store, "grant_role_to_user", grant)
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    ada, bisi, chidi = [await _person(db, n) for n in ("Ada Owner", "Bisi Teacher", "Chidi")]
    school = School(name=f"Ada's {uuid.uuid4().hex[:6]}", code=f"T-{uuid.uuid4().hex[:16]}")
    grade = GradeLevel(name=f"JSS1-{uuid.uuid4().hex[:4]}", sequence=1)
    subject = Subject(name="Mathematics", code=f"M{uuid.uuid4().hex[:5]}", category="Science")
    db.add_all([school, grade, subject])
    await db.flush()
    course = Course(name="JSS1 Mathematics", subject_id=subject.id, grade_level_id=grade.id)
    gold = Class(name="JSS1 Gold", school_id=school.id, grade_level_id=grade.id)
    db.add_all([course, gold])
    await db.flush()
    tcs = TermClassSubject(course_id=course.id, class_id=gold.id, term="First Term", year="2026")
    db.add(tcs)
    await db.flush()
    db.add_all(
        [
            SchoolMember(school_id=school.id, user_id=ada.id, role=WorkspaceRole.OWNER),
            SchoolMember(school_id=school.id, user_id=bisi.id, role=WorkspaceRole.TEACHER),
            TeacherWorkspace(teacher_id=bisi.id, term_class_subject_id=tcs.id),
        ]
    )
    await db.commit()
    for user in (ada, bisi, chidi):
        enforcer.add_grouping_policy(str(user.id), "teacher")

    caller = _Caller(_teacher(bisi))

    async def _db() -> AsyncIterator[AsyncSession]:
        yield db

    async def _actor(authorization: str | None = Header(default=None)) -> Actor:
        if caller.actor is not None:
            return caller.actor
        return await actor_for_credentials(db, code=None, authorization=authorization)

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_actor] = _actor
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http, caller, {"ada": ada, "bisi": bisi, "chidi": chidi, "gold": gold.id}
    finally:
        app.dependency_overrides.clear()


async def _add(
    http: AsyncClient, world: dict[str, object], first: str = "Tunde", surname: str = "Obi"
):
    return await http.post(
        f"/classes/{world['gold']}/learners", json={"first_name": first, "surname": surname}
    )


async def _sign_in(http: AsyncClient, username: str, password: str):
    return await http.post("/auth/learner", json={"username": username, "password": password})


def _bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


@pytest.mark.asyncio
async def test_a_learner_signs_in_with_their_student_id_and_changes_the_surname_password(
    world,  # type: ignore[no-untyped-def]
) -> None:
    http, caller, places = world
    added = await _add(http, places)
    assert added.status_code == 201, added.text
    card = added.json()
    assert card["full_name"] == "Tunde Obi"
    assert card["username"].startswith("OBI-") and len(card["username"]) == 8
    assert card["password"] == "obi"

    caller.actor = None
    signed = await _sign_in(http, card["username"].lower(), "obi")
    assert signed.status_code == 200, signed.text
    assert signed.json()["must_change"] is True
    learner = _bearer(signed.json()["session_token"])
    me = (await http.get("/auth/me", headers=learner)).json()
    assert (me["role"], me["student_id"], me["password_change_required"]) == (
        "student",
        card["learner_id"],
        True,
    )
    blocked = await http.get(SUBMISSIONS, headers=learner)
    assert (blocked.status_code, blocked.json()["detail"]) == (403, "Change your password first.")

    too_short = await http.post(
        "/auth/learner/password", json={"current": "obi", "new": "abc"}, headers=learner
    )
    kept = await http.post(
        "/auth/learner/password", json={"current": "obi", "new": "obi"}, headers=learner
    )
    changed = await http.post(
        "/auth/learner/password", json={"current": "obi", "new": "sunflower7"}, headers=learner
    )
    assert (too_short.status_code, kept.status_code, changed.status_code) == (422, 422, 204)
    assert (await http.get(SUBMISSIONS, headers=learner)).status_code == 200
    assert (await _sign_in(http, card["username"], "obi")).status_code == 401
    assert (await _sign_in(http, card["username"], "sunflower7")).json()["must_change"] is False


@pytest.mark.asyncio
async def test_wrong_passwords_lock_the_sign_in_and_a_reset_brings_back_the_surname(
    world,  # type: ignore[no-untyped-def]
    db: AsyncSession,
) -> None:
    http, caller, places = world
    card = (await _add(http, places, "Kemi", "Adeyemi-Bello")).json()
    assert card["username"].startswith("ADE-") and card["password"] == "adeyemi-bello"
    caller.actor = None

    tries = [(await _sign_in(http, card["username"], "wrong")).status_code for _ in range(5)]
    locked = await _sign_in(http, card["username"], card["password"])

    assert tries == [401] * 5
    assert locked.status_code == 429 and "Try again in" in locked.json()["detail"]
    unknown = await _sign_in(http, "NOB-0000", "x")
    assert (unknown.status_code, unknown.json()["detail"]) == (
        401,
        "That student ID and password do not match.",
    )

    caller.actor = _teacher(places["ada"])  # type: ignore[arg-type]
    reset = await http.post(f"/learners/{card['learner_id']}/sign-in")
    assert reset.status_code == 200, reset.text
    assert (reset.json()["username"], reset.json()["password"]) == (
        card["username"],
        "adeyemi-bello",
    )
    caller.actor = None
    again = await _sign_in(http, card["username"], "adeyemi-bello")
    assert again.status_code == 200 and again.json()["must_change"] is True


@pytest.mark.asyncio
async def test_only_a_teacher_of_the_class_adds_lists_or_resets_its_learners(
    world,  # type: ignore[no-untyped-def]
) -> None:
    http, caller, places = world
    card = (await _add(http, places)).json()
    listed = (await http.get(f"/classes/{places['gold']}/sign-ins")).json()
    assert [
        (r["full_name"], r["username"], r["must_change"], r["starting_password"]) for r in listed
    ] == [("Tunde Obi", card["username"], True, "obi")]

    caller.actor = _teacher(places["chidi"])  # type: ignore[arg-type]
    refused = {
        "add": await _add(http, places, "Ngozi", "Eze"),
        "list": await http.get(f"/classes/{places['gold']}/sign-ins"),
        "reset": await http.post(f"/learners/{card['learner_id']}/sign-in"),
    }
    caller.actor = _teacher(places["bisi"])  # type: ignore[arg-type]
    refused["no surname"] = await _add(http, places, "Ngozi", "  ")
    refused["no such class"] = await http.post(
        f"/classes/{uuid.uuid4()}/learners", json={"first_name": "A", "surname": "B"}
    )

    assert {why: r.status_code for why, r in refused.items()} == {
        "add": 403,
        "list": 403,
        "reset": 403,
        "no surname": 422,
        "no such class": 403,
    }


@pytest.mark.asyncio
async def test_a_teacher_lists_and_reads_only_the_learners_of_their_own_workspaces(
    world,  # type: ignore[no-untyped-def]
) -> None:
    http, caller, places = world
    card = (await _add(http, places)).json()

    own = await http.get("/learners")
    caller.actor = _teacher(places["chidi"])  # type: ignore[arg-type]
    other = await http.get("/learners")
    other_read = await http.get(f"/learners/{card['learner_id']}")

    assert [row["sign_in_id"] for row in own.json()["items"]] == [card["username"]]
    assert other.json()["items"] == []
    assert other_read.status_code == 404
