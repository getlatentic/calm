"""Google's OpenID Connect provider: where a sign-in starts, and what proves it finished.

The visitor signs in at Google, which sends them back with a code. The API exchanges the code,
with the client secret and the PKCE verifier, for an ID token. The token counts only when it is
signed with a key the issuer publishes, was issued by that issuer for this client, has not
expired, carries the nonce this sign-in sent, and names an email the issuer has verified.
"""

from __future__ import annotations

import asyncio
import hmac
import os
from collections.abc import Mapping
from dataclasses import dataclass
from functools import lru_cache
from urllib.parse import urlencode, urlsplit

import httpx
import jwt

from app.config import CONFIG
from app.domains.users.application.google_redirect import SignInAttempt, code_challenge
from app.domains.users.application.sign_in_accounts import GoogleIdentity

GOOGLE_ISSUER = "https://accounts.google.com"
# Google signs some ID tokens with the issuer written without its scheme.
_GOOGLE_ISSUERS = [GOOGLE_ISSUER, "accounts.google.com"]
_LOCAL_HOSTS = {"localhost", "127.0.0.1"}


class GoogleSignInError(Exception):
    """The sign-in at Google did not prove who the visitor is."""


class GoogleSignInNotSetUpError(Exception):
    """This server has no client secret, so it cannot finish a Google sign-in."""


@dataclass(frozen=True)
class GoogleClient:
    issuer: str
    client_id: str
    client_secret: str


@dataclass(frozen=True)
class _Endpoints:
    authorization: str
    token: str
    keys: str


def issuer_from(environ: Mapping[str, str]) -> str:
    """Google, unless GOOGLE_OIDC_ISSUER names a test provider on this machine.

    Only a localhost issuer can stand in for Google, so a deployed server cannot be pointed
    at a provider that signs anyone in.
    """
    issuer = environ.get("GOOGLE_OIDC_ISSUER", "").strip() or CONFIG.sign_in.google_issuer
    if issuer == GOOGLE_ISSUER:
        return issuer
    parts = urlsplit(issuer)
    if parts.scheme != "http" or parts.hostname not in _LOCAL_HOSTS:
        raise ValueError(
            f"GOOGLE_OIDC_ISSUER must be Google or a localhost test provider: {issuer}"
        )
    return issuer.rstrip("/")


def google_client(environ: Mapping[str, str] = os.environ) -> GoogleClient:
    secret = environ.get("GOOGLE_OAUTH_CLIENT_SECRET", "").strip()
    if not secret:
        raise GoogleSignInNotSetUpError("GOOGLE_OAUTH_CLIENT_SECRET is not set")
    return GoogleClient(
        issuer=issuer_from(environ),
        client_id=CONFIG.sign_in.google_client_id,
        client_secret=secret,
    )


def _http() -> httpx.AsyncClient:
    return httpx.AsyncClient(timeout=CONFIG.sign_in.google_timeout_seconds)


_endpoints_by_issuer: dict[str, _Endpoints] = {}


async def _endpoints(issuer: str) -> _Endpoints:
    # One entry per issuer, and a server trusts one issuer: the cache cannot grow.
    if issuer not in _endpoints_by_issuer:
        try:
            async with _http() as http:
                reply = await http.get(f"{issuer}/.well-known/openid-configuration")
                reply.raise_for_status()
                found = reply.json()
            _endpoints_by_issuer[issuer] = _Endpoints(
                authorization=found["authorization_endpoint"],
                token=found["token_endpoint"],
                keys=found["jwks_uri"],
            )
        except (httpx.HTTPError, ValueError, KeyError) as error:
            raise GoogleSignInError(f"cannot read {issuer}'s configuration: {error}") from error
    return _endpoints_by_issuer[issuer]


async def authorization_url(client: GoogleClient, attempt: SignInAttempt, redirect_uri: str) -> str:
    """Google's sign-in page, set to send the visitor back to ``redirect_uri``."""
    endpoints = await _endpoints(client.issuer)
    query = urlencode(
        {
            "response_type": "code",
            "client_id": client.client_id,
            "redirect_uri": redirect_uri,
            "scope": "openid email profile",
            "state": attempt.state,
            "nonce": attempt.nonce,
            "code_challenge": code_challenge(attempt.verifier),
            "code_challenge_method": "S256",
            "prompt": "select_account",
        }
    )
    return f"{endpoints.authorization}?{query}"


async def _id_token(
    client: GoogleClient, endpoints: _Endpoints, code: str, verifier: str, redirect_uri: str
) -> str:
    form = {
        "grant_type": "authorization_code",
        "code": code,
        "redirect_uri": redirect_uri,
        "client_id": client.client_id,
        "client_secret": client.client_secret,
        "code_verifier": verifier,
    }
    try:
        async with _http() as http:
            reply = await http.post(endpoints.token, data=form)
    except httpx.HTTPError as error:
        raise GoogleSignInError(f"cannot reach the token endpoint: {error}") from error
    if reply.status_code != 200:
        raise GoogleSignInError(f"the code was refused: {reply.status_code} {reply.text[:200]}")
    token = reply.json().get("id_token")
    if not isinstance(token, str):
        raise GoogleSignInError("the token endpoint returned no ID token")
    return token


@lru_cache(maxsize=4)
def _keys(jwks_uri: str) -> jwt.PyJWKClient:
    # It keeps the keys it fetched, so most checks make no network call, and refetches when a
    # token names a key it has not seen.
    return jwt.PyJWKClient(
        jwks_uri, cache_keys=True, lifespan=3600, timeout=int(CONFIG.sign_in.google_timeout_seconds)
    )


def _claims(client: GoogleClient, jwks_uri: str, token: str) -> dict:
    issuers = _GOOGLE_ISSUERS if client.issuer == GOOGLE_ISSUER else [client.issuer]
    try:
        key = _keys(jwks_uri).get_signing_key_from_jwt(token)
        return jwt.decode(
            token,
            key.key,
            algorithms=["RS256"],
            audience=client.client_id,
            issuer=issuers,
            leeway=60,
            options={"require": ["exp", "iat", "sub", "aud", "iss"]},
        )
    except jwt.PyJWKClientError as error:
        raise GoogleSignInError(f"cannot read the issuer's signing keys: {error}") from error
    except jwt.InvalidTokenError as error:
        raise GoogleSignInError(str(error)) from error


def identity_from(claims: dict, nonce: str) -> GoogleIdentity:
    """The person the checked claims name, for the sign-in that sent ``nonce``."""
    if not hmac.compare_digest(str(claims.get("nonce", "")), nonce):
        raise GoogleSignInError("the ID token is not for this sign-in")
    email = claims.get("email")
    if not email or claims.get("email_verified") is not True:
        raise GoogleSignInError("Google has not verified this email")
    return GoogleIdentity(uid=str(claims["sub"]), email=str(email).lower(), name=claims.get("name"))


async def finish_sign_in(
    client: GoogleClient, attempt: SignInAttempt, code: str, redirect_uri: str
) -> GoogleIdentity:
    """The Google account the returned ``code`` proves; ``GoogleSignInError`` otherwise."""
    endpoints = await _endpoints(client.issuer)
    token = await _id_token(client, endpoints, code, attempt.verifier, redirect_uri)
    claims = await asyncio.to_thread(_claims, client, endpoints.keys, token)
    return identity_from(claims, attempt.nonce)
