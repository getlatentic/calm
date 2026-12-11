"""The guest link: a visitor tries the teacher's chat without signing up, within daily limits."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from datetime import datetime, timedelta
from urllib.parse import parse_qsl

import pytest
import pytest_asyncio
from fastapi import Depends, FastAPI, HTTPException, status
from fastapi.routing import APIRoute
from httpx import ASGITransport, AsyncClient, MockTransport, Response
from httpx import Request as HttpRequest
from pydantic import BaseModel
from sqlalchemy import func, select, update
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG, GuestTeacherConfig
from app.db.deps import get_db
from app.domains.school.models import SchoolMember
from app.domains.school.models.structure import Class
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models.syllabus import SchemeOfWork
from app.domains.users.api.guest_routes import counts_as_guest_ask
from app.domains.users.application import guest_teachers, new_teacher
from app.domains.users.application.guest_teachers import GuestLimitError, count_guest_ask
from app.domains.users.infrastructure import turnstile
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


#: The page a guest class is opened from, and the token its widget gives a person.
PAGE = "http://localhost:3000"
PERSON = "solved-on-localhost"

#: What the fake siteverify answers, by token.
SITEVERIFY = {
    PERSON: {"success": True, "action": "guest_teacher", "hostname": "localhost"},
    "solved-elsewhere": {"success": True, "action": "guest_teacher", "hostname": "evil.example"},
    "solved-for-login": {"success": True, "action": "login", "hostname": "localhost"},
}


@pytest.fixture(autouse=True)
def siteverify(monkeypatch: pytest.MonkeyPatch) -> list[dict[str, str]]:
    """A fake Cloudflare siteverify; returns the forms it was sent."""
    sent: list[dict[str, str]] = []

    def answer(request: HttpRequest) -> Response:
        form = dict(parse_qsl(request.content.decode()))
        sent.append(form)
        refused = {"success": False, "error-codes": ["invalid-input-response"]}
        return Response(200, json=SITEVERIFY.get(form["response"], refused))

    monkeypatch.setenv(turnstile.ENV_VAR, "test-secret")
    monkeypatch.delenv("CORS_ALLOWED_ORIGINS", raising=False)
    monkeypatch.setattr(turnstile, "_http", lambda: AsyncClient(transport=MockTransport(answer)))
    return sent


async def _ask_for_guest(
    client: AsyncClient, address: str = "203.0.113.7", token: str = PERSON, origin: str = PAGE
) -> Response:
    return await client.post(
        "/auth/guest-teacher",
        headers={"X-Real-IP": address, "Origin": origin},
        json={"turnstile_token": token},
    )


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

    async def not_yours() -> None:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "Not your lesson.")

    @app.post("/refused", dependencies=[Depends(counts_as_guest_ask), Depends(not_yours)])
    async def refused() -> None:
        return None

    @app.post("/message", status_code=204, dependencies=[Depends(counts_as_guest_ask)])
    async def message(body: _Message) -> None:
        return None

    return app


class _Message(BaseModel):
    text: str


@pytest_asyncio.fixture
async def asks(db: AsyncSession) -> AsyncIterator[AsyncClient]:
    async for http in _client(_asks_app(), db):
        yield http


async def _open_guest(client: AsyncClient, address: str = "203.0.113.7") -> dict[str, str]:
    opened = await _ask_for_guest(client, address)
    assert opened.status_code == 201, opened.text
    return {"Authorization": f"Bearer {opened.json()['session_token']}"}


async def _asks_by(db: AsyncSession, user_id: str) -> int:
    query = select(func.count()).select_from(GuestAsk).where(GuestAsk.user_id == uuid.UUID(user_id))
    return (await db.execute(query)).scalar_one()


async def test_the_guest_link_opens_a_teacher_with_a_class_kept_until_five_idle_days(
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
    assert abs(expires.replace(tzinfo=None) - opened_at - timedelta(days=5)) < timedelta(seconds=5)
    ends_at = datetime.fromisoformat(me["guest_ends_at"]).replace(tzinfo=None)
    assert abs(ends_at - expires.replace(tzinfo=None)) < timedelta(seconds=5), (
        "ends with the session"
    )


async def test_each_use_moves_a_guests_end_on_and_an_ended_class_stays_ended(
    client: AsyncClient, db: AsyncSession
) -> None:
    await add_template_curricula(db, "Mathematics")
    guest = await _open_guest(client)
    user_id = uuid.UUID((await client.get("/auth/me", headers=guest)).json()["teacher_id"])
    now = utc_now().replace(tzinfo=None)

    await _set_session_end(db, user_id, now + timedelta(days=1))
    await client.get("/auth/me", headers=guest)
    renewed = await _session_end(db, user_id)
    await _set_session_end(db, user_id, now - timedelta(seconds=1))
    ended = await client.get("/auth/me", headers=guest)

    assert abs(renewed - now - timedelta(days=5)) < timedelta(seconds=5)
    assert ended.json()["role"] == "anonymous", "five idle days end the class for good"
    assert await _session_end(db, user_id) < now, "an ended session is not renewed"


async def _set_session_end(db: AsyncSession, user_id: uuid.UUID, ends: datetime) -> None:
    await db.execute(
        update(SignInSession).where(SignInSession.user_id == user_id).values(expires_at=ends)
    )
    await db.commit()


async def _session_end(db: AsyncSession, user_id: uuid.UUID) -> datetime:
    db.expire_all()
    ends = await db.scalar(select(SignInSession.expires_at).where(SignInSession.user_id == user_id))
    assert ends is not None
    return ends.replace(tzinfo=None)


async def test_the_guest_link_shows_the_class_a_guest_will_be_given_before_it_is_made(
    client: AsyncClient, db: AsyncSession
) -> None:
    await add_template_curricula(db, "Mathematics")

    shown = await client.get("/auth/guest-teacher/class")
    assert shown.status_code == 200, shown.text
    preview = shown.json()
    guest = await _open_guest(client)
    me = (await client.get("/auth/me", headers=guest)).json()
    school_id = await db.scalar(
        select(SchoolMember.school_id).where(SchoolMember.user_id == uuid.UUID(me["teacher_id"]))
    )
    given = await db.scalars(
        select(SchemeOfWork.title)
        .join(TermClassSubject, TermClassSubject.id == SchemeOfWork.term_class_subject_id)
        .join(Class, Class.id == TermClassSubject.class_id)
        .where(Class.school_id == school_id, TermClassSubject.term == preview["term"])
        .order_by(SchemeOfWork.week_number)
    )

    assert (preview["class_name"], preview["subject_name"]) == ("JSS1", "Mathematics")
    assert [week["title"] for week in preview["scheme"]["weeks"]] == list(given)


async def test_no_guest_class_is_shown_when_a_new_teacher_would_choose_one(
    client: AsyncClient, db: AsyncSession
) -> None:
    await add_template_curricula(db, "Mathematics", "Basic Science")

    shown = await client.get("/auth/guest-teacher/class")

    assert shown.status_code == 404


async def test_one_address_opens_five_guests_an_hour(client: AsyncClient) -> None:
    for _ in range(5):
        await _open_guest(client, "203.0.113.7")

    sixth = await _ask_for_guest(client, "203.0.113.7")
    elsewhere = await _ask_for_guest(client, "198.51.100.2")

    assert sixth.status_code == 429
    assert sixth.json()["detail"] == "Too many guest classes from here. Try again in an hour."
    assert elsewhere.status_code == 201


async def test_guests_are_capped_for_the_day_across_addresses(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    _limits(monkeypatch, per_day=2)
    await _open_guest(client, "198.51.100.1")
    await _open_guest(client, "198.51.100.2")

    third = await _ask_for_guest(client, "198.51.100.3")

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


async def test_a_request_the_route_refuses_gives_its_ask_back(
    client: AsyncClient, asks: AsyncClient, db: AsyncSession
) -> None:
    guest = await _open_guest(client)
    user_id = (await client.get("/auth/me", headers=guest)).json()["teacher_id"]

    refused = await asks.post("/refused", headers=guest)
    invalid = await asks.post("/message", headers=guest, json={})
    accepted = await asks.post("/message", headers=guest, json={"text": "Make the slides."})

    assert (refused.status_code, invalid.status_code, accepted.status_code) == (403, 422, 204)
    assert await _asks_by(db, user_id) == 1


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


async def _guests(db: AsyncSession) -> int:
    return (await db.execute(select(func.count()).select_from(SignInSession))).scalar_one()


async def test_cloudflare_is_sent_the_token_secret_and_address(
    client: AsyncClient, siteverify: list[dict[str, str]]
) -> None:
    await _open_guest(client, "203.0.113.9")

    assert siteverify == [{"secret": "test-secret", "response": PERSON, "remoteip": "203.0.113.9"}]


@pytest.mark.parametrize(
    ("token", "origin", "status_code"),
    [
        ("never-solved", PAGE, 403),
        ("solved-elsewhere", PAGE, 403),
        ("solved-for-login", PAGE, 403),
        (PERSON, "https://evil.example", 403),
    ],
    ids=["unsolved", "another-host", "another-action", "page-not-calm"],
)
async def test_no_guest_is_opened_unless_turnstile_passes_on_this_page(
    client: AsyncClient, db: AsyncSession, token: str, origin: str, status_code: int
) -> None:
    refused = await _ask_for_guest(client, token=token, origin=origin)

    assert refused.status_code == status_code
    assert await _guests(db) == 0


async def test_a_request_without_a_token_is_refused(client: AsyncClient) -> None:
    refused = await client.post("/auth/guest-teacher", headers={"Origin": PAGE}, json={})

    assert refused.status_code == 422


async def test_without_a_secret_guest_classes_are_off(
    client: AsyncClient, db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv(turnstile.ENV_VAR)

    refused = await _ask_for_guest(client)

    assert refused.status_code == 503
    assert await _guests(db) == 0


async def test_when_cloudflare_does_not_answer_no_guest_is_opened(
    client: AsyncClient, db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    def broken(request: HttpRequest) -> Response:
        return Response(502, text="bad gateway")

    monkeypatch.setattr(turnstile, "_http", lambda: AsyncClient(transport=MockTransport(broken)))

    refused = await _ask_for_guest(client)

    assert refused.status_code == 503
    assert await _guests(db) == 0
