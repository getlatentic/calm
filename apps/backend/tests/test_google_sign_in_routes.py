"""Google sign-in through the API, from the first redirect to a session, against a fake Google."""

from __future__ import annotations

import time
from collections.abc import AsyncIterator
from urllib.parse import parse_qs, urlsplit

import pytest
import pytest_asyncio
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.db.deps import get_db
from app.shared.roles import ROLE_ANONYMOUS
from tests.google_support import (
    FRONTEND,
    FakeGoogle,
    back_from_google,
    fake_google,
    to_google,
)


@pytest.fixture
def google(monkeypatch: pytest.MonkeyPatch) -> FakeGoogle:
    return fake_google(monkeypatch)


@pytest_asyncio.fixture
async def client(db: AsyncSession, google: FakeGoogle) -> AsyncIterator[AsyncClient]:
    from app.main import app

    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http
    finally:
        app.dependency_overrides.pop(get_db, None)


@pytest.mark.asyncio
async def test_a_google_sign_in_ends_in_a_session_on_the_page_the_visitor_asked_for(
    client: AsyncClient, google: FakeGoogle
) -> None:
    sent = await to_google(client, google, "/invites/tok-1")

    back = await back_from_google(client, code="google-code", state=sent["state"])
    landing = urlsplit(back.headers["location"])
    code = landing.fragment.removeprefix("code=")
    handed = await client.post("/auth/oidc/handoff", json={"code": code})
    bearer = {"Authorization": f"Bearer {handed.json()['session_token']}"}
    me = await client.get("/auth/me", headers=bearer)
    replayed = await client.post("/auth/oidc/handoff", json={"code": code})

    assert sent["client_id"] == CONFIG.sign_in.google_client_id
    assert sent["redirect_uri"] == "http://test/auth/oidc/google/callback"
    assert sent["code_challenge_method"] == "S256" and sent["scope"] == "openid email profile"
    assert google.exchanged[0]["client_secret"] == "test-secret"
    assert back.status_code == 302
    assert f"{landing.scheme}://{landing.netloc}{landing.path}" == f"{FRONTEND}/sign-in/done"
    assert landing.query == "next=/invites/tok-1"
    assert "calm_google_sign_in=" in back.headers["set-cookie"], "the attempt cookie is cleared"
    assert me.json()["role"] == "teacher" and me.json()["email"] == "ada@example.org"
    assert replayed.status_code == 401, "a handoff code works once"


@pytest.mark.asyncio
async def test_a_deployed_api_names_its_public_callback_and_keeps_a_host_only_cookie(
    client: AsyncClient, google: FakeGoogle, monkeypatch: pytest.MonkeyPatch
) -> None:
    public = "https://calm-api.getlatentic.com/api/auth/oidc/google/callback"
    monkeypatch.setenv("GOOGLE_OAUTH_REDIRECT_URI", public)

    started = await client.get("/auth/oidc/google/start", params={"origin": FRONTEND})

    cookie = started.headers["set-cookie"]
    assert parse_qs(urlsplit(started.headers["location"]).query)["redirect_uri"] == [public]
    assert cookie.startswith("__Host-calm_google_sign_in=")
    assert "Secure" in cookie and "HttpOnly" in cookie and "SameSite=lax" in cookie


@pytest.mark.parametrize(
    ("change", "error"),
    [
        ({"state": "someone-elses-state"}, "failed"),
        ({"code": "a-made-up-code"}, "failed"),
        ({"error": "access_denied"}, "cancelled"),
    ],
)
@pytest.mark.asyncio
async def test_a_reply_that_does_not_belong_to_this_sign_in_sends_the_visitor_back(
    client: AsyncClient, google: FakeGoogle, change: dict, error: str
) -> None:
    sent = await to_google(client, google)

    back = await back_from_google(
        client, **{"code": "google-code", "state": sent["state"], **change}
    )

    assert back.headers["location"] == f"{FRONTEND}/sign-in?error={error}"


@pytest.mark.parametrize(
    "claims",
    [
        {"email_verified": False},
        {"nonce": "a-replayed-token"},
        {"aud": "another-client.apps.googleusercontent.com"},
        {"iss": "https://evil.example"},
        {"exp": int(time.time()) - 3600},
    ],
)
@pytest.mark.asyncio
async def test_an_id_token_that_fails_a_check_signs_no_one_in(
    client: AsyncClient, google: FakeGoogle, claims: dict
) -> None:
    sent = await to_google(client, google)
    google.claims = {**google.claims, **claims}
    if "nonce" in claims:
        google.nonce = claims["nonce"]

    back = await back_from_google(client, code="google-code", state=sent["state"])

    assert back.headers["location"] == f"{FRONTEND}/sign-in?error=failed"


@pytest.mark.asyncio
async def test_a_callback_without_its_cookie_or_from_an_unknown_site_is_refused(
    client: AsyncClient, google: FakeGoogle
) -> None:
    stray = await back_from_google(client, code="google-code", state="anything")
    elsewhere = await client.get(
        "/auth/oidc/google/start", params={"origin": "https://evil.example"}
    )
    off_site = await to_google(client, google, "//evil.example/path")

    assert stray.status_code == 400
    assert elsewhere.status_code == 400
    back = await back_from_google(client, code="google-code", state=off_site["state"])
    assert urlsplit(back.headers["location"]).query == "next=/app"


@pytest.mark.asyncio
async def test_without_a_client_secret_google_sign_in_is_off(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.delenv("GOOGLE_OAUTH_CLIENT_SECRET")

    started = await client.get("/auth/oidc/google/start", params={"origin": FRONTEND})
    refused = await client.post("/auth/oidc/handoff", json={"code": "x" * 32})
    me = await client.get("/auth/me")

    assert started.status_code == 503
    assert refused.status_code == 401
    assert me.json()["role"] == ROLE_ANONYMOUS
