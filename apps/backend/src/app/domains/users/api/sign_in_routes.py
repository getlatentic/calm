"""Sign in with Google, and sign out.

Every route here is open: signing in is how a visitor gets a session, and signing out needs only
the session it ends.

Google sign-in is three steps. ``start`` sends the browser to Google, keeping the attempt in a
cookie for the API's host. Google sends it back to ``callback``, which checks the reply, finds or
makes the account, and sends the browser to the frontend with a one-time code. The frontend
trades that code at ``handoff`` for a session token.
"""

from __future__ import annotations

import hmac
import logging
import os
from urllib.parse import quote

from fastapi import APIRouter, Depends, Header, HTTPException, Query, Request, Response, status
from fastapi.responses import RedirectResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.config import CONFIG
from app.cors import allowed_origin
from app.db.deps import get_db
from app.domains.school.application.class_setup_ports import ClassSetupStore
from app.domains.school.infrastructure.class_setup_store import SqlAlchemyClassSetup
from app.domains.users.application.google_redirect import (
    SignInAttempt,
    from_cookie,
    new_attempt,
    safe_next,
    to_cookie,
)
from app.domains.users.application.google_sign_in import (
    hand_off_google_sign_in,
    open_handed_off_session,
    sign_out,
)
from app.domains.users.application.sign_in_accounts import (
    EmailInUseError,
    GoogleIdentity,
    SignInAccounts,
)
from app.domains.users.infrastructure.google_oidc import (
    GoogleSignInError,
    GoogleSignInNotSetUpError,
    authorization_url,
    finish_sign_in,
    google_client,
)
from app.domains.users.infrastructure.guest_handover_store import SqlAlchemyGuestHandover
from app.domains.users.infrastructure.sign_in_store import SqlAlchemySignInAccounts
from app.shared.schema_base import StrictRequest

log = logging.getLogger(__name__)

router = APIRouter(prefix="/auth", tags=["auth"])

_ATTEMPT_COOKIE = "calm_google_sign_in"


def sign_in_accounts(db: AsyncSession = Depends(get_db)) -> SignInAccounts:
    return SqlAlchemySignInAccounts(db)


def class_setup(db: AsyncSession = Depends(get_db)) -> ClassSetupStore:
    return SqlAlchemyClassSetup(db)


def _redirect_uri(request: Request) -> str:
    # Behind nginx the API's public address is not the one it serves on, so a deploy names it.
    configured = os.environ.get("GOOGLE_OAUTH_REDIRECT_URI", "").strip()
    return configured or str(request.url_for("google_sign_in_callback"))


def _cookie_name(secure: bool) -> str:
    # "__Host-": the browser takes it only from this host, so a sibling subdomain cannot plant it.
    return f"__Host-{_ATTEMPT_COOKIE}" if secure else _ATTEMPT_COOKIE


def _frontend_origin(origin: str | None) -> str | None:
    return allowed_origin(origin, os.environ.get("CORS_ALLOWED_ORIGINS", ""))


@router.get("/oidc/google/start")
async def start_google_sign_in(
    request: Request,
    origin: str = Query(max_length=256),
    next_path: str | None = Query(default=None, alias="next", max_length=512),
    guest_claim: str | None = Query(default=None, max_length=128),
) -> RedirectResponse:
    """Send the browser to Google's sign-in page; a guest's claim goes along with it."""
    frontend = _frontend_origin(origin)
    if frontend is None:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Sign in from the CALM website.")
    try:
        client = google_client()
        attempt = new_attempt(frontend, next_path, guest_claim)
        redirect_uri = _redirect_uri(request)
        to_google = await authorization_url(client, attempt, redirect_uri)
    except GoogleSignInNotSetUpError as error:
        raise HTTPException(
            status.HTTP_503_SERVICE_UNAVAILABLE, "Google sign-in is off."
        ) from error
    except GoogleSignInError as error:
        log.warning("Google sign-in could not start: %s", error)
        raise HTTPException(status.HTTP_502_BAD_GATEWAY, "Google did not answer.") from error
    secure = redirect_uri.startswith("https://")
    response = RedirectResponse(to_google, status_code=status.HTTP_302_FOUND)
    response.set_cookie(
        _cookie_name(secure),
        to_cookie(attempt),
        max_age=CONFIG.sign_in.attempt_minutes * 60,
        httponly=True,
        secure=secure,
        samesite="lax",
        path="/",
    )
    return response


def _back_to_frontend(url: str, secure: bool) -> RedirectResponse:
    response = RedirectResponse(url, status_code=status.HTTP_302_FOUND)
    response.delete_cookie(_cookie_name(secure), path="/", secure=secure, httponly=True)
    return response


async def _identity(attempt: SignInAttempt, code: str, redirect_uri: str) -> GoogleIdentity | None:
    try:
        return await finish_sign_in(google_client(), attempt, code, redirect_uri)
    except (GoogleSignInError, GoogleSignInNotSetUpError) as error:
        log.warning("Google sign-in was refused: %s", error)
        return None


@router.get("/oidc/google/callback", name="google_sign_in_callback")
async def finish_google_sign_in(
    request: Request,
    code: str | None = Query(default=None, max_length=2048),
    state: str | None = Query(default=None, max_length=256),
    error: str | None = Query(default=None, max_length=256),
    db: AsyncSession = Depends(get_db),
    accounts: SignInAccounts = Depends(sign_in_accounts),
    classes: ClassSetupStore = Depends(class_setup),
) -> RedirectResponse:
    """Check Google's reply, then send the browser to the frontend with a one-time code."""
    redirect_uri = _redirect_uri(request)
    secure = redirect_uri.startswith("https://")
    attempt = from_cookie(request.cookies.get(_cookie_name(secure)))
    frontend = _frontend_origin(attempt.origin) if attempt else None
    if attempt is None or frontend is None:
        raise HTTPException(
            status.HTTP_400_BAD_REQUEST, "This sign-in expired. Start again from the CALM website."
        )
    if error is not None:
        return _back_to_frontend(f"{frontend}/sign-in?error=cancelled", secure)
    if not code or not state or not hmac.compare_digest(state, attempt.state):
        return _back_to_frontend(f"{frontend}/sign-in?error=failed", secure)
    identity = await _identity(attempt, code, redirect_uri)
    if identity is None:
        return _back_to_frontend(f"{frontend}/sign-in?error=failed", secure)
    try:
        handoff = await hand_off_google_sign_in(
            db,
            accounts,
            classes,
            identity,
            guests=SqlAlchemyGuestHandover(db),
            guest_claim=attempt.guest_claim,
        )
    except EmailInUseError:
        log.warning("Google sign-in refused: the email belongs to another Google account")
        return _back_to_frontend(f"{frontend}/sign-in?error=email_in_use", secure)
    next_path = quote(safe_next(attempt.next_path), safe="/?=&")
    return _back_to_frontend(f"{frontend}/sign-in/done?next={next_path}#code={handoff}", secure)


class HandoffRequest(StrictRequest):
    code: str = Field(min_length=20, max_length=128)


class SignedInResponse(BaseModel):
    session_token: str
    role: str


@router.post("/oidc/handoff", response_model=SignedInResponse)
async def take_sign_in_handoff(
    payload: HandoffRequest,
    db: AsyncSession = Depends(get_db),
    accounts: SignInAccounts = Depends(sign_in_accounts),
) -> SignedInResponse:
    """Trade the code from a finished Google sign-in for a session token."""
    signed_in = await open_handed_off_session(db, accounts, payload.code)
    if signed_in is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "This sign-in expired. Sign in again.")
    return SignedInResponse(session_token=signed_in.session_token, role=signed_in.role)


@router.post("/sign-out", status_code=status.HTTP_204_NO_CONTENT, response_class=Response)
async def sign_out_session(
    authorization: str | None = Header(default=None),
    db: AsyncSession = Depends(get_db),
    accounts: SignInAccounts = Depends(sign_in_accounts),
) -> Response:
    """End the session the bearer token names; nothing to do without one."""
    scheme, _, token = (authorization or "").partition(" ")
    if scheme.lower() == "bearer" and token.strip():
        await sign_out(db, accounts, token.strip())
    return Response(status_code=status.HTTP_204_NO_CONTENT)
