"""The guest link: a visitor tries the teacher's chat without signing up, within daily limits."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from datetime import timedelta

import pytest
import pytest_asyncio
from fastapi import Depends, FastAPI
from fastapi.routing import APIRoute
from httpx import ASGITransport, AsyncClient
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG, GuestTeacherConfig
from app.db.deps import get_db
from app.domains.school.models import SchoolMember
from app.domains.school.models.structure import Class
from app.domains.users.api.guest_routes import counts_as_guest_ask
from app.domains.users.application import guest_teachers, new_teacher
from app.domains.users.application.guest_teachers import GuestLimitError, count_guest_ask
from app.domains.users.infrastructure.guest_store import SqlAlchemyGuestStore
from app.domains.users.models import GuestAsk, SignInSession
from app.shared.auth import Actor, get_actor
from app.shared.roles import ROLE_TEACHER
from app.shared.time import utc_now
from tests.template_curricula import add_template_curricula

pytestmark = pytest.mark.asyncio

#: Every route that starts model work, by method and path.
SPEND_ROUTES = {
    ("POST", "/content"),
    ("POST", "/content/{content_id}/revisions"),
    ("POST", "/content/{content_id}/chats/{chat_id}/messages"),
    ("POST", "/lessons/{lesson_id}/chats/{chat_id}/messages"),
    ("POST", "/artefact-revisions/threads/{thread_id}/turns"),
    ("POST", "/plan-imports"),
    ("POST", "/tutor/query"),
    ("POST", "/artefacts/lesson-plans/generate"),
    ("POST", "/artefacts/post-class-review-packs/regenerate"),
}


@pytest.fixture(autouse=True)
def _no_role_grants(monkeypatch: pytest.MonkeyPatch) -> None:
    async def grant(*, user_id: uuid.UUID, user_role: str) -> None:
        return None

    monkeypatch.setattr(new_teacher, "grant_role_to_user", grant)


def _limits(monkeypatch: pytest.MonkeyPatch, **limits: int) -> None:
    changed = GuestTeacherConfig(**limits)
    monkeypatch.setattr(
        guest_teachers, "CONFIG", CONFIG.model_copy(update={"guest_teachers": changed})
    )


async def _client(app: FastAPI, db: AsyncSession) -> AsyncIterator[AsyncClient]:
    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http
    finally:
        app.dependency_overrides.clear()


@pytest_asyncio.fixture
async def client(db: AsyncSession) -> AsyncIterator[AsyncClient]:
    from app.main import app

    async for http in _client(app, db):
        yield http


def _asks_app() -> FastAPI:
    """A route that only counts the ask, so no model is called."""
    app = FastAPI()

    @app.post("/ask", status_code=204, dependencies=[Depends(counts_as_guest_ask)])
    async def ask() -> None:
        return None

    return app


@pytest_asyncio.fixture
async def asks(db: AsyncSession) -> AsyncIterator[AsyncClient]:
    async for http in _client(_asks_app(), db):
        yield http


async def _open_guest(client: AsyncClient, address: str = "203.0.113.7") -> dict[str, str]:
    opened = await client.post("/auth/guest-teacher", headers={"X-Real-IP": address})
    assert opened.status_code == 201, opened.text
    return {"Authorization": f"Bearer {opened.json()['session_token']}"}


async def _asks_by(db: AsyncSession, user_id: str) -> int:
    query = select(func.count()).select_from(GuestAsk).where(GuestAsk.user_id == uuid.UUID(user_id))
    return (await db.execute(query)).scalar_one()


async def test_the_guest_link_opens_a_teacher_with_a_class_signed_in_for_a_day(
    client: AsyncClient, db: AsyncSession
) -> None:
    await add_template_curricula(db, "Mathematics")
    opened_at = utc_now().replace(tzinfo=None)

    guest = await _open_guest(client)
    me = (await client.get("/auth/me", headers=guest)).json()

    user_id = uuid.UUID(me["teacher_id"])
    school_id = await db.scalar(
        select(SchoolMember.school_id).where(SchoolMember.user_id == user_id)
    )
    classes = list(await db.scalars(select(Class.name).where(Class.school_id == school_id)))
    expires = await db.scalar(
        select(SignInSession.expires_at).where(SignInSession.user_id == user_id)
    )
    assert me["role"] == ROLE_TEACHER and me["is_guest"] is True
    assert me["email"].endswith("@guest.invalid"), "no mail can reach or leave a guest"
    assert classes == ["JSS1"]
    assert expires is not None
    # MySQL keeps whole seconds.
    assert abs(expires.replace(tzinfo=None) - opened_at - timedelta(hours=24)) < timedelta(
        seconds=5
    )


async def test_one_address_opens_five_guests_an_hour(client: AsyncClient) -> None:
    for _ in range(5):
        await _open_guest(client, "203.0.113.7")

    sixth = await client.post("/auth/guest-teacher", headers={"X-Real-IP": "203.0.113.7"})
    elsewhere = await client.post("/auth/guest-teacher", headers={"X-Real-IP": "198.51.100.2"})

    assert sixth.status_code == 429
    assert sixth.json()["detail"] == "Too many guest classes from here. Try again in an hour."
    assert elsewhere.status_code == 201


async def test_guests_are_capped_for_the_day_across_addresses(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _limits(monkeypatch, per_day=2)
    await _open_guest(client, "198.51.100.1")
    await _open_guest(client, "198.51.100.2")

    third = await client.post("/auth/guest-teacher", headers={"X-Real-IP": "198.51.100.3"})

    assert third.status_code == 429
    assert third.json()["detail"] == "Guest classes are full for today. Try again tomorrow."


async def test_a_guest_has_twenty_asks_a_day(
    client: AsyncClient, asks: AsyncClient, db: AsyncSession
) -> None:
    guest = await _open_guest(client)
    user_id = (await client.get("/auth/me", headers=guest)).json()["teacher_id"]

    allowed = [(await asks.post("/ask", headers=guest)).status_code for _ in range(20)]
    refused = await asks.post("/ask", headers=guest)

    assert allowed == [204] * 20
    assert refused.status_code == 429
    assert refused.json()["detail"] == (
        "You have used today's 20 asks. Sign in with Google to keep going."
    )
    assert await _asks_by(db, user_id) == 20, "a refused ask is not counted"


async def test_all_guests_together_share_a_daily_cap(
    client: AsyncClient, asks: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _limits(monkeypatch, asks_per_day_total=3)
    first = await _open_guest(client, "198.51.100.1")
    second = await _open_guest(client, "198.51.100.2")

    statuses = [
        (await asks.post("/ask", headers=who)).status_code for who in (first, first, second)
    ]
    refused = await asks.post("/ask", headers=second)

    assert statuses == [204] * 3
    assert refused.status_code == 429
    assert refused.json()["detail"].startswith("Guests have used today's asks.")


async def test_asks_older_than_a_day_no_longer_count(client: AsyncClient, db: AsyncSession) -> None:
    guest = await _open_guest(client)
    user_id = uuid.UUID((await client.get("/auth/me", headers=guest)).json()["teacher_id"])
    store = SqlAlchemyGuestStore(db)
    yesterday = utc_now() - timedelta(hours=25)
    for _ in range(20):
        await count_guest_ask(store, user_id=user_id, now=yesterday)

    with pytest.raises(GuestLimitError):
        await count_guest_ask(store, user_id=user_id, now=yesterday)
    await count_guest_ask(store, user_id=user_id, now=utc_now())


async def test_a_signed_up_teachers_asks_are_not_counted(db: AsyncSession) -> None:
    app = _asks_app()
    teacher = Actor(role=ROLE_TEACHER, auth_id="google|1098765", teacher_id=uuid.uuid4())
    app.dependency_overrides[get_actor] = lambda: teacher

    async for http in _client(app, db):
        statuses = [(await http.post("/ask")).status_code for _ in range(25)]

    assert statuses == [204] * 25
    assert (await db.execute(select(func.count()).select_from(GuestAsk))).scalar_one() == 0


async def test_every_route_that_starts_model_work_counts_a_guests_ask() -> None:
    from app.main import app

    counted = {
        (method, route.path)
        for route in app.routes
        if isinstance(route, APIRoute)
        and any(d.dependency is counts_as_guest_ask for d in route.dependencies)
        for method in route.methods
    }

    assert counted == SPEND_ROUTES


async def test_a_guest_cannot_send_invites(client: AsyncClient) -> None:
    guest = await _open_guest(client)

    sent = await client.post(
        f"/workspaces/{uuid.uuid4()}/invites",
        json={"email": "friend@example.org"},
        headers={**guest, "Origin": "http://localhost:3000"},
    )

    assert sent.status_code == 403
    assert sent.json()["detail"] == "Sign in with Google to do this."


async def test_an_ask_for_a_guest_who_is_no_longer_kept_is_refused(db: AsyncSession) -> None:
    with pytest.raises(GuestLimitError, match="This guest class has ended"):
        await count_guest_ask(SqlAlchemyGuestStore(db), user_id=uuid.uuid4(), now=utc_now())

    assert (await db.execute(select(func.count()).select_from(GuestAsk))).scalar_one() == 0
