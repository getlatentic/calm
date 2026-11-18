"""Check a Firebase ID token from Google sign-in, and read who it names.

The token is a JWT that Google signs with keys it publishes. A token counts only when its
signature checks out against those keys, it was issued for our Firebase project, it has not
expired, it came from Google sign-in, and Google has verified the email.
"""

from __future__ import annotations

import asyncio
from dataclasses import dataclass
from functools import lru_cache

import jwt

from app.config import CONFIG


class InvalidGoogleTokenError(Exception):
    """The token does not prove a Google sign-in to this project."""


@dataclass(frozen=True)
class GoogleIdentity:
    uid: str
    email: str
    name: str | None


@lru_cache(maxsize=1)
def _keys() -> jwt.PyJWKClient:
    # One client for the process: it keeps the keys it has fetched, so most checks make no
    # network call, and refetches when a token names a key it has not seen.
    return jwt.PyJWKClient(
        CONFIG.sign_in.firebase_keys_url,
        cache_keys=True,
        lifespan=3600,
        timeout=int(CONFIG.sign_in.keys_timeout_seconds),
    )


def _decode(token: str) -> dict:
    project = CONFIG.sign_in.firebase_project_id
    try:
        key = _keys().get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            key.key,
            algorithms=["RS256"],
            audience=project,
            issuer=f"https://securetoken.google.com/{project}",
            options={"require": ["exp", "iat", "sub", "aud", "iss"]},
        )
    except jwt.PyJWKClientError as error:
        raise InvalidGoogleTokenError(f"cannot read Google's signing keys: {error}") from error
    except jwt.InvalidTokenError as error:
        raise InvalidGoogleTokenError(str(error)) from error


def identity_from(claims: dict) -> GoogleIdentity:
    """The person the checked claims name; refused unless they signed in with Google."""
    provider = (claims.get("firebase") or {}).get("sign_in_provider")
    if provider != "google.com":
        raise InvalidGoogleTokenError(f"signed in with {provider!r}, not Google")
    email = claims.get("email")
    if not email or claims.get("email_verified") is not True:
        raise InvalidGoogleTokenError("Google has not verified this email")
    uid = claims.get("sub")
    if not uid:
        raise InvalidGoogleTokenError("the token names no account")
    return GoogleIdentity(uid=str(uid), email=str(email).lower(), name=claims.get("name"))


async def verify_google_token(token: str) -> GoogleIdentity:
    """The Google account a Firebase ID token proves; ``InvalidGoogleTokenError`` otherwise."""
    claims = await asyncio.to_thread(_decode, token)
    return identity_from(claims)
