"""A class's syllabus is for its teachers and staff; nobody else reads it or the school lists."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import TeacherWorkspace
from app.domains.teaching.models.syllabus import SchemeOfWork
from app.shared.auth import Actor, get_actor
from tests.membership_support import class_with_teacher

TEACHER, OTHER = uuid.uuid4(), uuid.uuid4()


@pytest_asyncio.fixture
async def offering(db: AsyncSession) -> tuple[uuid.UUID, uuid.UUID]:
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    class_id = uuid.uuid4()
    tcs = TermClassSubject(
        course_id=uuid.uuid4(), class_id=class_id, term="First Term", year="2024/2025"
    )
    db.add_all([*class_with_teacher(class_id, TEACHER), tcs])
    await db.flush()
    week = SchemeOfWork(term_class_subject_id=tcs.id, week_number=1, title="Week 1")
    db.add_all([TeacherWorkspace(teacher_id=TEACHER, term_class_subject_id=tcs.id), week])
    await db.commit()
    return tcs.id, week.id


def _teacher(teacher_id: uuid.UUID) -> Actor:
    return Actor(role="teacher", auth_id=f"google|{teacher_id}", teacher_id=teacher_id)


@pytest_asyncio.fixture
async def client(db: AsyncSession) -> AsyncIterator[tuple[AsyncClient, list[Actor]]]:
    from app.main import app

    caller = [Actor(role="anonymous", auth_id="anonymous")]
    app.dependency_overrides[get_db] = lambda: db
    app.dependency_overrides[get_actor] = lambda: caller[0]
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http, caller
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_only_the_classs_teacher_reads_its_syllabus(
    offering: tuple[uuid.UUID, uuid.UUID], client: tuple[AsyncClient, list[Actor]]
) -> None:
    http, caller = client
    tcs_id, week_id = offering
    paths = (f"/teaching/term-class-subjects/by-id/{tcs_id}", f"/teaching/scheme-of-work/{week_id}")

    seen = {}
    for name, actor in (
        ("anonymous", Actor(role="anonymous", auth_id="anonymous")),
        ("other", _teacher(OTHER)),
        ("teacher", _teacher(TEACHER)),
    ):
        caller[0] = actor
        seen[name] = [(await http.get(path)).status_code for path in paths]

    assert seen == {"anonymous": [404, 404], "other": [404, 404], "teacher": [200, 200]}


@pytest.mark.asyncio
async def test_signed_out_visitors_get_no_school_or_people_lists(
    client: tuple[AsyncClient, list[Actor]],
) -> None:
    http, _ = client

    for path in (
        "/school/schools",
        "/school/classes",
        "/school/setup/catalog",
        "/school/setup/workspaces",
        f"/school/schools/{uuid.uuid4()}",
    ):
        assert (await http.get(path)).status_code == 403, path
