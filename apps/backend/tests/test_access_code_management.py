"""Who may get a new access code, and from whom: no second, hidden way into an account."""

from __future__ import annotations

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.users.application.access_codes import hash_access_code
from app.domains.users.infrastructure.sign_in_store import SqlAlchemySignInAccounts
from app.domains.users.models import User
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, actor_for_code, get_actor

pytestmark = pytest.mark.asyncio

_ADMIN = Actor(role="admin", auth_id="key|admin@example.org", full_name="Admin")


async def _user(db: AsyncSession, auth_id: str, role: str) -> User:
    email = auth_id.partition("|")[2]
    user = User(auth_id=auth_id, email=email, full_name=email, role=role)
    db.add(user)
    await db.commit()
    return user


async def _post(db: AsyncSession, monkeypatch: pytest.MonkeyPatch, path: str, body=None):  # type: ignore[no-untyped-def]
    async def _allow(*_args, **_kwargs) -> None:
        """The Casbin layer has its own tests in ``test_authz.py``."""

    async def _db():  # type: ignore[no-untyped-def]
        yield db

    monkeypatch.setattr(authz, "enforce", _allow)
    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_actor] = lambda: _ADMIN
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            return await client.post(path, json=body)
    finally:
        app.dependency_overrides.clear()


async def test_a_code_account_gets_a_new_code_and_the_old_one_stops_working(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    rater = await _user(db, "key|rater@example.org", "rater")
    rater.access_code_hash = hash_access_code("calm_old")
    await db.commit()

    response = await _post(db, monkeypatch, f"/auth/users/{rater.id}/access-code")

    assert response.status_code == 200
    code = response.json()["access_code"]
    assert (await actor_for_code(db, code)).auth_id == "key|rater@example.org"
    assert (await actor_for_code(db, "calm_old")).role == "anonymous"


@pytest.mark.parametrize("auth_id", ["google|1098765", "learner|OBI-0838", "email|new@example.org"])
async def test_an_account_that_signs_in_another_way_is_not_given_a_code(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch, auth_id: str
) -> None:
    user = await _user(db, auth_id, "teacher")

    response = await _post(db, monkeypatch, f"/auth/users/{user.id}/access-code")

    assert response.status_code == 409
    await db.refresh(user)
    assert user.access_code_hash is None


async def test_an_admin_cannot_reset_a_researchers_code(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    researcher = await _user(db, "key|researcher@example.org", "research_manager")

    response = await _post(db, monkeypatch, f"/auth/users/{researcher.id}/access-code")

    assert response.status_code == 403
    await db.refresh(researcher)
    assert researcher.access_code_hash is None


async def test_an_admin_cannot_create_a_researcher(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    body = {"access_code": True, "email": "x@example.org", "role": "research_manager"}

    response = await _post(db, monkeypatch, "/auth/users", body)

    assert response.status_code == 403
    assert "access_code" not in response.json()


async def test_google_sign_in_does_not_claim_a_code_account_by_its_email(
    db: AsyncSession,
) -> None:
    await _user(db, "key|alice@example.org", "teacher")
    waiting = await _user(db, "email|bob@example.org", "teacher")
    accounts = SqlAlchemySignInAccounts(db)

    assert await accounts.find(auth_id="google|111", email="alice@example.org") is None
    found = await accounts.find(auth_id="google|222", email="bob@example.org")
    assert found is not None and found.user_id == waiting.id
