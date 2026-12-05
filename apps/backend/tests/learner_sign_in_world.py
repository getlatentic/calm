"""A school with a class, its owner, a teacher of it and a stranger, and the real routes."""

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
from app.domains.learners.api.sign_in_routes import failures_by_address
from app.domains.learners.infrastructure import sign_in_store
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models import Class, Course, School, SchoolMember, TermClassSubject
from app.domains.school.models.core import GradeLevel, Subject
from app.domains.teaching.models import TeacherWorkspace
from app.domains.users.models import User
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, actor_for_credentials, get_actor
from app.shared.failure_window import FailureWindow
from migrations.data.casbin_policy_seed import _CAPABILITY_POLICIES


@dataclass
class Caller:
    #: A teacher stands in as themselves; none sends the request's own credentials.
    actor: Actor | None


def teacher_actor(user: User) -> Actor:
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
async def learner_world(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> AsyncIterator[tuple[AsyncClient, Caller, dict[str, object]]]:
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

    caller = Caller(teacher_actor(bisi))

    async def _db() -> AsyncIterator[AsyncSession]:
        yield db

    async def _actor(authorization: str | None = Header(default=None)) -> Actor:
        if caller.actor is not None:
            return caller.actor
        return await actor_for_credentials(db, code=None, authorization=authorization)

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_actor] = _actor
    window = FailureWindow(limit=20, window_seconds=900, max_keys=100)
    app.dependency_overrides[failures_by_address] = lambda: window
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http, caller, {"ada": ada, "bisi": bisi, "chidi": chidi, "gold": gold.id}
    finally:
        app.dependency_overrides.clear()


async def add_learner(
    http: AsyncClient, places: dict[str, object], first: str = "Tunde", surname: str = "Obi"
):
    return await http.post(
        f"/classes/{places['gold']}/learners", json={"first_name": first, "surname": surname}
    )


async def sign_in_as(http: AsyncClient, username: str, password: str):
    return await http.post("/auth/learner", json={"username": username, "password": password})


def bearer(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}
