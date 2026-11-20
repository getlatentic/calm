"""The admin's Users list: one page at a time from the database, by name, narrowed by role."""

from __future__ import annotations

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.users.infrastructure.repository import UserRepository
from app.domains.users.models import User
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, get_actor

pytestmark = pytest.mark.asyncio

_ADMIN = Actor(role="admin", auth_id="code|admin-list", full_name="Admin")


async def _users_page(db: AsyncSession, monkeypatch: pytest.MonkeyPatch, query: str) -> dict:
    async def _allow(*_args, **_kwargs) -> None:
        """The Casbin layer has its own tests in ``test_authz.py``."""

    async def _db():  # type: ignore[no-untyped-def]
        yield db

    monkeypatch.setattr(authz, "enforce", _allow)
    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_actor] = lambda: _ADMIN
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            return (await client.get(f"/auth/users?{query}")).json()
    finally:
        app.dependency_overrides.clear()


async def test_users_come_a_page_at_a_time_by_name_and_narrow_by_role(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    for name, role in [
        ("Cara", "teacher"),
        ("Ada", "teacher"),
        ("Bola", "student"),
        ("Dayo", "teacher"),
    ]:
        db.add(User(auth_id=f"code|{name}", email=f"{name}@x.test", full_name=name, role=role))
    await db.commit()

    first = await _users_page(db, monkeypatch, "page=1&page_size=2")
    teachers = await _users_page(db, monkeypatch, "role=teacher&page=2&page_size=2")

    assert [user["full_name"] for user in first["items"]] == ["Ada", "Bola"]
    assert "auth_id" not in first["items"][0], "an access code never reaches the browser"
    assert first["items"][0]["sign_in_method"] == "access_code"
    assert first["total"] == 4
    assert [user["full_name"] for user in teachers["items"]] == ["Dayo"]
    assert teachers["total"] == 3


async def test_only_teachers_and_admins_can_be_given_a_class(db: AsyncSession) -> None:
    for name, role in [
        ("Bola", "teacher"),
        ("Ada", "admin"),
        ("Chidi", "student"),
        ("Dayo", "rater"),
        ("Efe", "research_manager"),
    ]:
        db.add(User(auth_id=f"code|{name}", email=f"{name}@x.test", full_name=name, role=role))
    await db.commit()

    staff = await UserRepository().list_teaching_staff(db)

    assert [user.full_name for user in staff] == ["Ada", "Bola"]
