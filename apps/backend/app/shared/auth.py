"""Code-identity RBAC primitives.

Identity is carried by the ``x-teacher-code`` header. A code ``X`` resolves to a
``Teacher`` row via ``auth_id = "code|X"``; the teacher's ``role`` column drives
authorization. There is intentionally no login/session layer — this is a
research prototype whose identities are short codes.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass

from fastapi import Depends, Header, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.users.application.service import UserApplicationService

ROLE_RESEARCH_MANAGER = "research_manager"
ROLE_TEACHER = "teacher"
ROLE_ANONYMOUS = "anonymous"


@dataclass(frozen=True)
class Actor:
    """The resolved caller behind a request."""

    role: str
    auth_id: str
    teacher_id: uuid.UUID | None = None
    email: str | None = None

    @property
    def is_research_manager(self) -> bool:
        return self.role == ROLE_RESEARCH_MANAGER


async def get_actor(
    x_teacher_code: str | None = Header(default=None, alias="x-teacher-code"),
    db: AsyncSession = Depends(get_db),
) -> Actor:
    """Resolve the caller from the ``x-teacher-code`` header.

    A missing header (or an unknown code) yields an anonymous actor rather than
    silently defaulting to a privileged identity, so gated routes fail closed.
    """
    if not x_teacher_code:
        return Actor(role=ROLE_ANONYMOUS, auth_id="anonymous")

    auth_id = f"code|{x_teacher_code}"
    teacher = await UserApplicationService().get_teacher_by_auth_id(db=db, auth_id=auth_id)
    if not teacher:
        return Actor(role=ROLE_ANONYMOUS, auth_id=auth_id)

    return Actor(
        role=teacher.role,
        auth_id=teacher.auth_id,
        teacher_id=teacher.id,
        email=teacher.email,
    )


async def require_research_manager(actor: Actor = Depends(get_actor)) -> Actor:
    """Gate a route to research-manager actors; raise 403 otherwise."""
    if not actor.is_research_manager:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="This action requires the research-manager role.",
        )
    return actor
