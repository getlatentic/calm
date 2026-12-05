"""The admin's Schools list, and what makes a school: newest first, a page at a time; a code made
from the name; a real school's name unique, a personal workspace's not."""

from __future__ import annotations

from datetime import timedelta

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.school.application.errors import SchoolApplicationError
from app.domains.school.application.service import SchoolApplicationService
from app.domains.school.models.structure import School
from app.domains.school.schemas import SchoolCreateRequest, SchoolUpdateRequest
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, get_actor
from app.shared.paging import MAX_PAGE_SIZE, PageRequest
from app.shared.time import utc_now
from migrations.data.personal_workspaces import (
    mark_personal_workspaces,
    rename_personal_workspaces,
)

pytestmark = pytest.mark.asyncio

_ADMIN = Actor(role="admin", auth_id="code|admin-schools", full_name="Admin")


async def test_schools_come_newest_first_a_page_at_a_time(db: AsyncSession) -> None:
    for age, code in enumerate(["NEW", "MID", "OLD"]):
        db.add(School(name=f"School {code}", code=code, created_at=utc_now() - timedelta(days=age)))
    await db.commit()

    first = await SchoolApplicationService().page_of_schools(db=db, request=PageRequest(1, 2))
    last = await SchoolApplicationService().page_of_schools(db=db, request=PageRequest(2, 2))

    assert [school.school_code for school in first.items] == ["NEW", "MID"]
    assert [school.school_code for school in last.items] == ["OLD"]
    assert (first.total, first.page, first.page_size) == (3, 1, 2)


async def test_schools_and_personal_workspaces_are_told_apart(db: AsyncSession) -> None:
    db.add_all(
        [
            School(name="Ada Obi's classes", code="T-0123456789abcdef", kind="personal"),
            School(name="Ada Obi's classes", code="T-fedcba9876543210", kind="personal"),
            School(name="Kings College", code="KC"),
        ]
    )
    await db.commit()
    service = SchoolApplicationService()

    schools = await service.page_of_schools(db=db, request=PageRequest(1, 10), kind="school")
    personal = await service.page_of_schools(db=db, request=PageRequest(1, 10), kind="personal")

    assert [(s.name, s.kind) for s in schools.items] == [("Kings College", "school")]
    assert [s.kind for s in personal.items] == ["personal", "personal"], "two teachers, one name"


async def test_personal_workspaces_are_marked_and_lose_the_id_their_names_carried(
    db: AsyncSession,
) -> None:
    db.add_all(
        [
            School(name="Ada Obi's classes (0123abcd)", code="T-0123abcd45678901"),
            School(name="Kings College (Lagos)", code="KCL"),
        ]
    )
    await db.flush()
    conn = await db.connection()

    marked = await conn.run_sync(mark_personal_workspaces)
    renamed = await conn.run_sync(rename_personal_workspaces)
    again = (
        await conn.run_sync(mark_personal_workspaces),
        await conn.run_sync(rename_personal_workspaces),
    )
    rows = sorted((await db.execute(select(School.name, School.kind))).tuples())

    assert (marked, renamed, again) == (1, 1, (0, 0))
    assert rows == [("Ada Obi's classes", "personal"), ("Kings College (Lagos)", "school")]


async def test_a_new_school_gets_a_free_code_made_from_its_name(db: AsyncSession) -> None:
    db.add(School(name="Old Kings", code="KINGS-COLLEGE"))
    await db.commit()
    service = SchoolApplicationService()

    first = await service.create_school(db=db, payload=SchoolCreateRequest(name="Kings College"))
    renamed = await service.update_school(
        db=db, school_id=first.id, payload=SchoolUpdateRequest(name="King's College, Lagos")
    )

    assert first.school_code == "KINGS-COLLEGE-2"
    assert renamed.school_code == "KINGS-COLLEGE-2", "a rename keeps the code"
    assert renamed.kind == "school"


async def test_a_real_school_name_is_taken_once(db: AsyncSession) -> None:
    service = SchoolApplicationService()
    await service.create_school(db=db, payload=SchoolCreateRequest(name="Kings College"))

    with pytest.raises(SchoolApplicationError) as refused:
        await service.create_school(db=db, payload=SchoolCreateRequest(name="Kings College"))
    assert refused.value.status_code == 409

    with pytest.raises(IntegrityError):
        async with db.begin_nested():
            db.add(School(name="Kings College", code="KC-RAW"))
            await db.flush()


async def test_a_page_larger_than_the_limit_is_refused(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def _allow(*_args, **_kwargs) -> None:
        """The Casbin layer has its own tests in ``test_authz.py``."""

    async def _db():  # type: ignore[no-untyped-def]
        yield db

    monkeypatch.setattr(authz, "enforce", _allow)
    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_actor] = lambda: _ADMIN
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            too_big = await client.get(f"/school/schools?page_size={MAX_PAGE_SIZE + 1}")
            page_zero = await client.get("/school/schools?page=0")
            fine = await client.get(f"/school/schools?page_size={MAX_PAGE_SIZE}")
    finally:
        app.dependency_overrides.clear()

    assert (too_big.status_code, page_zero.status_code, fine.status_code) == (422, 422, 200)


async def test_only_a_code_of_a_personal_workspace_marks_one(db: AsyncSession) -> None:
    db.add_all(
        [
            School(name="Square", code="T-SQUARE"),
            School(name="Capitals", code="T-FEDCBA9876543210-X"),
            School(name="Mine", code="T-0123abcd45678901"),
        ]
    )
    await db.flush()
    conn = await db.connection()

    marked = await conn.run_sync(mark_personal_workspaces)
    kinds = dict((await db.execute(select(School.name, School.kind))).tuples().all())

    assert marked == 1
    assert kinds == {"Square": "school", "Capitals": "school", "Mine": "personal"}
