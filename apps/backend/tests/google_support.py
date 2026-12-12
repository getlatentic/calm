"""A fake Google for sign-in tests: its discovery, token and key endpoints."""

from __future__ import annotations

import base64
import hashlib
import time
import uuid
from dataclasses import dataclass, field
from types import SimpleNamespace
from urllib.parse import parse_qs, urlsplit

import httpx
import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa
from httpx import AsyncClient

from app.config import CONFIG
from app.domains.users.application import google_sign_in, new_teacher
from app.domains.users.infrastructure import google_oidc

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


def fake_google(monkeypatch: pytest.MonkeyPatch) -> FakeGoogle:
    """Point sign-in at a fake Google; role grants are skipped."""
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


async def to_google(
    client: AsyncClient, google: FakeGoogle, next_path: str = "/app", **extra: str
) -> dict:
    started = await client.get(
        "/auth/oidc/google/start", params={"origin": FRONTEND, "next": next_path, **extra}
    )
    assert started.status_code == 302, started.text
    query = {k: v[0] for k, v in parse_qs(urlsplit(started.headers["location"]).query).items()}
    google.challenge, google.nonce = query["code_challenge"], query["nonce"]
    return query


async def back_from_google(client: AsyncClient, **params: str) -> httpx.Response:
    return await client.get("/auth/oidc/google/callback", params=params)
