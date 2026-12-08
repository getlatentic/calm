"""Google sign-in through the API, from the first redirect to a session, against a fake Google."""

from __future__ import annotations

import base64
import hashlib
import time
import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass, field
from types import SimpleNamespace
from urllib.parse import parse_qs, urlsplit

import httpx
import jwt
import pytest
import pytest_asyncio
from cryptography.hazmat.primitives.asymmetric import rsa
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.db.deps import get_db
from app.domains.users.application import google_sign_in, new_teacher
from app.domains.users.infrastructure import google_oidc
from app.shared.roles import ROLE_ANONYMOUS

ISSUER = google_oidc.GOOGLE_ISSUER
FRONTEND = "http://localhost:3000"
SIGNING = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@dataclass
class FakeGoogle:
    """Google's discovery and token endpoints, for a visitor who signed in as ``claims``."""

    claims: dict = field(
        default_factory=lambda: {
            "sub": "1098765",
            "email": "Ada@Example.org",
            "email_verified": True,
            "name": "Ada Obi",
        }
    )
    challenge: str = ""
    nonce: str = ""
    exchanged: list[dict] = field(default_factory=list)

    def handle(self, request: httpx.Request) -> httpx.Response:
        if request.url.path == "/.well-known/openid-configuration":
            return httpx.Response(
                200,
                json={
                    "authorization_endpoint": f"{ISSUER}/o/oauth2/v2/auth",
                    "token_endpoint": f"{ISSUER}/token",
                    "jwks_uri": f"{ISSUER}/certs",
                },
            )
        form = {k: v[0] for k, v in parse_qs(request.content.decode()).items()}
        self.exchanged.append(form)
        verifier_hash = hashlib.sha256(form["code_verifier"].encode()).digest()
        proven = base64.urlsafe_b64encode(verifier_hash).rstrip(b"=").decode() == self.challenge
        if form["code"] != "google-code" or not proven:
            return httpx.Response(400, json={"error": "invalid_grant"})
        now = int(time.time())
        token = jwt.encode(
            {
                "iss": ISSUER,
                "aud": CONFIG.sign_in.google_client_id,
                "iat": now,
                "exp": now + 3600,
                "nonce": self.nonce,
                **self.claims,
            },
            SIGNING,
            algorithm="RS256",
        )
        return httpx.Response(200, json={"id_token": token, "access_token": "unused"})


@pytest.fixture
def google(monkeypatch: pytest.MonkeyPatch) -> FakeGoogle:
    fake = FakeGoogle()
    monkeypatch.setenv("GOOGLE_OAUTH_CLIENT_SECRET", "test-secret")
    monkeypatch.delenv("GOOGLE_OIDC_ISSUER", raising=False)
    monkeypatch.delenv("GOOGLE_OAUTH_REDIRECT_URI", raising=False)
    monkeypatch.setattr(
        google_oidc, "_http", lambda: httpx.AsyncClient(transport=httpx.MockTransport(fake.handle))
    )
    monkeypatch.setattr(google_oidc, "_endpoints_by_issuer", {})
    keys = SimpleNamespace(
        get_signing_key_from_jwt=lambda _: SimpleNamespace(key=SIGNING.public_key())
    )
    monkeypatch.setattr(google_oidc, "_keys", lambda _uri: keys)

    async def grant(*, user_id: uuid.UUID, user_role: str) -> None:
        return None

    monkeypatch.setattr(google_sign_in, "grant_role_to_user", grant)
    monkeypatch.setattr(new_teacher, "grant_role_to_user", grant)
    return fake


@pytest_asyncio.fixture
async def client(db: AsyncSession, google: FakeGoogle) -> AsyncIterator[AsyncClient]:
    from app.main import app

    app.dependency_overrides[get_db] = lambda: db
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http
    finally:
        app.dependency_overrides.pop(get_db, None)


async def _to_google(client: AsyncClient, google: FakeGoogle, next_path: str = "/app") -> dict:
    started = await client.get(
        "/auth/oidc/google/start", params={"origin": FRONTEND, "next": next_path}
    )
    assert started.status_code == 302, started.text
    query = {k: v[0] for k, v in parse_qs(urlsplit(started.headers["location"]).query).items()}
    google.challenge, google.nonce = query["code_challenge"], query["nonce"]
    return query


async def _back_from_google(client: AsyncClient, **params: str) -> httpx.Response:
    return await client.get("/auth/oidc/google/callback", params=params)


@pytest.mark.asyncio
async def test_a_google_sign_in_ends_in_a_session_on_the_page_the_visitor_asked_for(
    client: AsyncClient, google: FakeGoogle
) -> None:
    sent = await _to_google(client, google, "/invites/tok-1")

    back = await _back_from_google(client, code="google-code", state=sent["state"])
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
    sent = await _to_google(client, google)

    back = await _back_from_google(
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
    sent = await _to_google(client, google)
    google.claims = {**google.claims, **claims}
    if "nonce" in claims:
        google.nonce = claims["nonce"]

    back = await _back_from_google(client, code="google-code", state=sent["state"])

    assert back.headers["location"] == f"{FRONTEND}/sign-in?error=failed"


@pytest.mark.asyncio
async def test_a_callback_without_its_cookie_or_from_an_unknown_site_is_refused(
    client: AsyncClient, google: FakeGoogle
) -> None:
    stray = await _back_from_google(client, code="google-code", state="anything")
    elsewhere = await client.get(
        "/auth/oidc/google/start", params={"origin": "https://evil.example"}
    )
    off_site = await _to_google(client, google, "//evil.example/path")

    assert stray.status_code == 400
    assert elsewhere.status_code == 400
    back = await _back_from_google(client, code="google-code", state=off_site["state"])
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
