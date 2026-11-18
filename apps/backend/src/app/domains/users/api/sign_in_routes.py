"""Sign in with Google, and sign out.

Both are open: signing in is how a visitor gets a session, and signing out needs only the
session it ends.
"""

from __future__ import annotations

from fastapi import APIRouter, Depends, Header, HTTPException, Response, status
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.school.application.own_class_provisioning import TemplateClassMissingError
from app.domains.users.application.google_sign_in import sign_in_with_google, sign_out
from app.domains.users.application.sign_in_accounts import SignInAccounts
from app.domains.users.infrastructure.firebase_tokens import (
    InvalidGoogleTokenError,
    verify_google_token,
)
from app.domains.users.infrastructure.sign_in_store import SqlAlchemySignInAccounts
from app.shared.schema_base import StrictRequest

router = APIRouter(prefix="/auth", tags=["auth"])


def sign_in_accounts(db: AsyncSession = Depends(get_db)) -> SignInAccounts:
    return SqlAlchemySignInAccounts(db)


class GoogleSignInRequest(StrictRequest):
    # A Firebase ID token is a JWT of about 1 KB; the cap refuses anything far larger.
    id_token: str = Field(min_length=20, max_length=8192)


class GoogleSignInResponse(BaseModel):
    session_token: str
    role: str
    new_account: bool


@router.post("/google", response_model=GoogleSignInResponse)
async def sign_in_google(
    payload: GoogleSignInRequest,
    db: AsyncSession = Depends(get_db),
    accounts: SignInAccounts = Depends(sign_in_accounts),
) -> GoogleSignInResponse:
    """Check the Google sign-in, then open a session for that person's account."""
    try:
        identity = await verify_google_token(payload.id_token)
    except InvalidGoogleTokenError as error:
        raise HTTPException(
            status.HTTP_401_UNAUTHORIZED, "Google sign-in was not accepted"
        ) from error
    try:
        signed_in = await sign_in_with_google(db, accounts, identity)
    except TemplateClassMissingError as error:
        raise HTTPException(status.HTTP_503_SERVICE_UNAVAILABLE, str(error)) from error
    return GoogleSignInResponse(
        session_token=signed_in.session_token,
        role=signed_in.role,
        new_account=signed_in.created,
    )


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
