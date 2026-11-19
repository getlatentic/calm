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
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models import SchoolMember
from app.domains.school.models.structure import Class, School
from app.domains.teaching.models import TeacherWorkspace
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


@pytest.mark.asyncio
async def test_a_new_person_becomes_a_teacher_who_owns_an_empty_workspace(
    db: AsyncSession, grants: list
) -> None:
    signed_in = await _sign_in(db)

    user = await db.get(User, signed_in.user_id)
    assert signed_in.created and user.role == "teacher" and user.auth_id == "google|google-ada"
    assert grants == [(user.id, "teacher")]
    [membership] = list(
        await db.scalars(select(SchoolMember).where(SchoolMember.user_id == user.id))
    )
    own_school = await db.get(School, membership.school_id)
    assert membership.role is WorkspaceRole.OWNER
    assert own_school.name.startswith("Ada Obi's classes")
    assert own_school.code.startswith("T-")
    assert list(await db.scalars(select(Class).where(Class.school_id == own_school.id))) == []
    assert (
        list(
            await db.scalars(select(TeacherWorkspace).where(TeacherWorkspace.teacher_id == user.id))
        )
        == []
    ), "classes are set up by the teacher, not given at sign-in"
    actor = await actor_for_session(db, signed_in.session_token)
    assert (actor.role, actor.teacher_id) == ("teacher", user.id)


@pytest.mark.asyncio
async def test_signing_in_again_reaches_the_same_account_and_keeps_both_sessions(
    db: AsyncSession,
) -> None:
    first = await _sign_in(db)

    second = await _sign_in(db)

    assert not second.created and second.user_id == first.user_id
    assert second.session_token != first.session_token
    schools = list(await db.scalars(select(School)))
    assert len(schools) == 1
    for token in (first.session_token, second.session_token):
        assert (await actor_for_session(db, token)).teacher_id == first.user_id


@pytest.mark.asyncio
async def test_a_verified_email_that_already_has_an_account_signs_in_to_it(
    db: AsyncSession,
) -> None:
    researcher = User(
        auth_id="code|researcher", email="ada@example.org", full_name="Ada", role="research_manager"
    )
    db.add(researcher)
    await db.commit()

    signed_in = await _sign_in(db)

    assert not signed_in.created and signed_in.user_id == researcher.id
    assert (await actor_for_session(db, signed_in.session_token)).role == "research_manager"
    assert list(await db.scalars(select(School))) == []


@pytest.mark.asyncio
async def test_staff_an_admin_added_by_email_sign_in_with_google_in_their_role(
    db: AsyncSession, grants: list
) -> None:
    researcher = User(
        auth_id="email|ada@example.org",
        email="ada@example.org",
        full_name="Ada",
        role="research_manager",
    )
    db.add(researcher)
    await db.commit()

    signed_in = await _sign_in(db)

    assert not signed_in.created and signed_in.user_id == researcher.id
    assert (await actor_for_session(db, signed_in.session_token)).role == "research_manager"
    assert grants == [], "no teacher role and no personal workspace for staff"
    assert list(await db.scalars(select(School))) == []


@pytest.mark.asyncio
async def test_a_session_ends_when_signed_out_or_expired(db: AsyncSession) -> None:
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
async def test_the_session_from_google_sign_in_identifies_the_caller(client: AsyncClient) -> None:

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
