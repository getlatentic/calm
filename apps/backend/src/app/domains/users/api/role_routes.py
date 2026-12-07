"""Change a staff member's role, from user management."""

from __future__ import annotations

import uuid
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.users.api.deps import role_grants
from app.domains.users.api.routes import UserSummaryResponse, user_summary
from app.domains.users.application.onboarding import RoleGrants
from app.domains.users.application.role_change import RoleChangeError, change_role
from app.shared.auth import Actor
from app.shared.authz import requires
from app.shared.schema_base import StrictRequest

router = APIRouter(prefix="/auth", tags=["auth"])


class RoleChangeRequest(StrictRequest):
    role: Literal["teacher", "research_manager", "admin"]


@router.patch("/users/{user_id}/role", response_model=UserSummaryResponse)
async def change_user_role(
    user_id: uuid.UUID,
    payload: RoleChangeRequest,
    db: AsyncSession = Depends(get_db),
    grants: RoleGrants = Depends(role_grants),
    actor: Actor = Depends(requires(obj="auth/user:*", act="update")),
) -> UserSummaryResponse:
    try:
        changed = await change_role(
            db,
            grants,
            user_id=user_id,
            role=payload.role,
            changed_by=actor.teacher_id,
            manager_role=actor.role,
        )
    except RoleChangeError as error:
        raise HTTPException(error.status_code, error.detail) from error
    user = changed.user
    return user_summary(
        user.id, user.auth_id, user.email, user.full_name, user.role, user.created_at
    )
