"""Identity introspection routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.shared.auth import Actor, get_actor

router = APIRouter(prefix="/auth", tags=["auth"])


class AuthMeResponse(BaseModel):
    """The resolved caller behind the current request."""

    role: str
    auth_id: str
    email: str | None = None
    full_name: str | None = None
    teacher_id: str | None = None
    is_research_manager: bool


@router.get("/me", response_model=AuthMeResponse)
async def get_me(actor: Actor = Depends(get_actor)) -> AuthMeResponse:
    """Return the caller's role + identity so the UI can gate surfaces + scope lists."""
    return AuthMeResponse(
        role=actor.role,
        auth_id=actor.auth_id,
        email=actor.email,
        full_name=actor.full_name,
        teacher_id=str(actor.teacher_id) if actor.teacher_id is not None else None,
        is_research_manager=actor.is_research_manager,
    )
