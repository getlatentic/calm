"""A Firebase ID token counts only when every check on it passes."""

from __future__ import annotations

import time
from types import SimpleNamespace

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import rsa

from app.config import CONFIG
from app.domains.users.infrastructure import firebase_tokens
from app.domains.users.infrastructure.firebase_tokens import (
    InvalidGoogleTokenError,
    verify_google_token,
)

PROJECT = CONFIG.sign_in.firebase_project_id
SIGNING = rsa.generate_private_key(public_exponent=65537, key_size=2048)
OTHER = rsa.generate_private_key(public_exponent=65537, key_size=2048)


@pytest.fixture(autouse=True)
def google_keys(monkeypatch: pytest.MonkeyPatch) -> None:
    keys = SimpleNamespace(
        get_signing_key_from_jwt=lambda token: SimpleNamespace(key=SIGNING.public_key())
    )
    monkeypatch.setattr(firebase_tokens, "_keys", lambda: keys)


def _token(key=SIGNING, **changes) -> str:
    now = int(time.time())
    claims = {
        "iss": f"https://securetoken.google.com/{PROJECT}",
        "aud": PROJECT,
        "sub": "google-uid-1",
        "iat": now,
        "exp": now + 3600,
        "email": "Ada@Example.org",
        "email_verified": True,
        "name": "Ada Obi",
        "firebase": {"sign_in_provider": "google.com"},
    }
    claims.update(changes)
    return jwt.encode(claims, key, algorithm="RS256", headers={"kid": "k1"})


@pytest.mark.asyncio
async def test_a_good_google_token_names_the_account_with_its_email_in_lower_case() -> None:
    identity = await verify_google_token(_token())

    assert (identity.uid, identity.email, identity.name) == (
        "google-uid-1",
        "ada@example.org",
        "Ada Obi",
    )


@pytest.mark.asyncio
@pytest.mark.parametrize(
    "token",
    [
        _token(key=OTHER),
        _token(aud="another-project"),
        _token(iss="https://securetoken.google.com/another-project"),
        _token(exp=int(time.time()) - 60),
        _token(firebase={"sign_in_provider": "password"}),
        _token(email_verified=False),
        _token(email=None),
    ],
    ids=[
        "signed-by-another-key",
        "for-another-project",
        "from-another-issuer",
        "expired",
        "not-google",
        "email-not-verified",
        "no-email",
    ],
)
async def test_a_token_that_fails_any_check_is_refused(token: str) -> None:
    with pytest.raises(InvalidGoogleTokenError):
        await verify_google_token(token)
