"""Identity introspection routes."""

from __future__ import annotations

from fastapi import APIRouter, Depends
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.evaluation.infrastructure.repository import EvaluationRepository
from app.domains.learners.infrastructure.repository import LearnerRepository
from app.shared.auth import (
    ROLE_RATER,
    ROLE_STUDENT,
    Actor,
    get_actor,
)

router = APIRouter(prefix="/auth", tags=["auth"])


class AuthMeResponse(BaseModel):
    """The resolved caller behind the current request.

    Role-specific scope ids (``rater_id``, ``student_id``) are populated only
    for that role so the frontend can branch its home without a second fetch.
    """

    role: str
    auth_id: str
    email: str | None = None
    full_name: str | None = None
    # The user's UUID — kept named ``teacher_id`` for frontend compat. It is
    # the same id for every role; rename in a later pass.
    teacher_id: str | None = None
    is_research_manager: bool
    # Public scope ids — populated per-role; everyone else gets None.
    rater_id: str | None = None
    student_id: str | None = None


@router.get("/me", response_model=AuthMeResponse)
async def get_me(
    actor: Actor = Depends(get_actor),
    db: AsyncSession = Depends(get_db),
) -> AuthMeResponse:
    """Return the caller's role + identity so the UI can gate surfaces + scope lists."""
    rater_id: str | None = None
    student_id: str | None = None
    if actor.teacher_id is not None:
        if actor.role == ROLE_RATER:
            rater = await EvaluationRepository().get_rater_by_user_id(
                db, user_id=actor.teacher_id
            )
            rater_id = rater.rater_id if rater is not None else None
        elif actor.role == ROLE_STUDENT:
            learner = await LearnerRepository().get_learner_by_user_id(
                db, actor.teacher_id
            )
            student_id = learner.student_id if learner is not None else None
    return AuthMeResponse(
        role=actor.role,
        auth_id=actor.auth_id,
        email=actor.email,
        full_name=actor.full_name,
        teacher_id=str(actor.teacher_id) if actor.teacher_id is not None else None,
        is_research_manager=actor.is_research_manager,
        rater_id=rater_id,
        student_id=student_id,
    )
