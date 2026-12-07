"""Give an account a new access code, from user management."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.users.application.service import UserApplicationService
from app.shared.auth import Actor
from app.shared.authz import requires

router = APIRouter(prefix="/auth", tags=["auth"])


class AccessCodeResponse(BaseModel):
    #: Shown once: only its hash is kept.
    access_code: str


@router.post("/users/{user_id}/access-code", response_model=AccessCodeResponse)
async def issue_access_code(
    user_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(requires(obj="auth/user:*", act="update")),
) -> AccessCodeResponse:
    """Make a new access code for the user. Their old code, if any, stops working."""
    code = await UserApplicationService().issue_access_code(db=db, user_id=user_id)
    if code is None:
        raise HTTPException(404, "user_not_found")
    return AccessCodeResponse(access_code=code)
