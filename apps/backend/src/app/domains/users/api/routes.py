"""Identity introspection routes."""

from __future__ import annotations

from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.evaluation.infrastructure.repository import EvaluationRepository
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.learners.infrastructure.repository import LearnerRepository
from app.domains.users.api.deps import role_grants, user_onboarding_store
from app.domains.users.application.guest_teachers import guest_ends_at
from app.domains.users.application.onboarding import (
    RoleGrants,
    UserOnboardingCommand,
    UserOnboardingError,
    UserOnboardingStore,
    onboard_user,
)
from app.domains.users.application.role_rank import may_manage
from app.domains.users.application.sign_in_method import SignInMethod, sign_in_method
from app.domains.users.infrastructure.guest_store import SqlAlchemyGuestStore
from app.domains.users.infrastructure.repository import UserRepository
from app.shared.auth import Actor, get_actor
from app.shared.authz import requires
from app.shared.paging import Page, PageRequest, page_request
from app.shared.roles import (
    ROLE_ADMIN,
    ROLE_RATER,
    ROLE_RESEARCH_MANAGER,
    ROLE_STUDENT,
    ROLE_TEACHER,
)
from app.shared.schema_base import StrictRequest, UtcDatetime

router = APIRouter(prefix="/auth", tags=["auth"])


class AuthMeResponse(BaseModel):
    """The resolved caller behind the current request.

    Role-specific scope ids (``rater_id``, ``student_id``) are populated only
    for that role so the frontend can branch its home without a second fetch.
    """

    role: str
    auth_id: str
    #: How the caller signs in, as the user list tells it; ``sign_in_id`` is a learner's student ID.
    sign_in_method: SignInMethod
    sign_in_id: str | None = None
    email: str | None = None
    full_name: str | None = None
    # The user's UUID — kept named ``teacher_id`` for frontend compat. It is
    # the same id for every role; rename in a later pass.
    teacher_id: str | None = None
    is_research_manager: bool
    # Public scope ids — populated per-role; everyone else gets None.
    rater_id: str | None = None
    student_id: str | None = None
    #: A learner still on their starting password changes it before anything else.
    password_change_required: bool = False
    #: A guest from the try-it link: no email, and work kept only in the browser that opened it.
    is_guest: bool = False
    #: When a guest's class ends unless it is used again; null for everyone else.
    guest_ends_at: UtcDatetime | None = None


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
            rater = await EvaluationRepository(db).get_rater_by_user_id(user_id=actor.teacher_id)
            rater_id = rater.rater_id if rater is not None else None
        elif actor.role == ROLE_STUDENT:
            learner = await LearnerRepository().get_learner_by_user_id(db, actor.teacher_id)
            student_id = learner.student_id if learner is not None else None
    ends_at = None
    if actor.is_guest and actor.teacher_id is not None:
        ends_at = await guest_ends_at(SqlAlchemyGuestStore(db), actor.teacher_id)
    method, sign_in_id = sign_in_method(actor.auth_id)
    return AuthMeResponse(
        role=actor.role,
        auth_id=actor.auth_id,
        sign_in_method=method,
        sign_in_id=sign_in_id,
        email=actor.email,
        full_name=actor.full_name,
        teacher_id=str(actor.teacher_id) if actor.teacher_id is not None else None,
        is_research_manager=actor.is_research_manager,
        rater_id=rater_id,
        student_id=student_id,
        password_change_required=actor.password_change_required,
        is_guest=actor.is_guest,
        guest_ends_at=ends_at,
    )


# --- User management (Phase I) ---


# Roles an admin can onboard via the unified user-create endpoint. A ``student``
# login must be paired with an existing StudentProfile (``student_id`` required) —
# the profile itself comes from the class roster (POST /learners).
_ONBOARDABLE_ROLES = Literal["research_manager", "teacher", "rater", "admin", "student"]


class UserSummaryResponse(BaseModel):
    """One row in the user list — base fields + the role-linked public id when present."""

    id: str
    # How they sign in, never the credential: ``sign_in_id`` is a learner's student ID only.
    sign_in_method: SignInMethod
    sign_in_id: str | None = None
    email: str | None
    full_name: str | None
    role: str
    created_at: UtcDatetime | None
    # When the user is bound to a role-specific profile, its public id is surfaced
    # here so the admin can see "this teacher login = X workspaces" at a glance
    # without another fetch (workspace count is a TODO; rater_id / student_id
    # land cleanly).
    rater_id: str | None = None
    student_id: str | None = None


class UserCreateRequest(StrictRequest):
    """Onboard a user. Without ``access_code`` they sign in with the Google account of ``email``."""

    # The server makes the code and returns it once; nobody chooses one.
    access_code: bool = False
    # Plain string by design — matches the User model and avoids the
    # email-validator dependency. UI should validate shape client-side.
    email: str = Field(..., min_length=3, max_length=255)
    full_name: str | None = Field(default=None, max_length=128)
    role: _ONBOARDABLE_ROLES
    # Required when ``role == "student"``: the StudentProfile (public id) this login is bound to.
    student_id: str | None = Field(default=None, max_length=64)


def user_summary(
    user_id: object,
    auth_id: str,
    email: str | None,
    full_name: str | None,
    role: str,
    created_at: datetime | None,
    *,
    rater_id: str | None = None,
    student_id: str | None = None,
) -> UserSummaryResponse:
    """A user as the user list shows them: how they sign in, never their credential."""
    method, sign_in_id = sign_in_method(auth_id)
    return UserSummaryResponse(
        id=str(user_id),
        sign_in_method=method,
        sign_in_id=sign_in_id,
        email=email,
        full_name=full_name,
        role=role,
        created_at=created_at,
        rater_id=rater_id,
        student_id=student_id,
    )


@router.get("/users", response_model=Page[UserSummaryResponse])
async def list_users(
    role: str | None = None,
    experiment_id: str | None = None,
    request: PageRequest = Depends(page_request),
    db: AsyncSession = Depends(get_db),
    _actor: Actor = Depends(requires(obj="auth/user:*", act="read")),
) -> Page[UserSummaryResponse]:
    """One page of users, by name, optionally narrowed to a role and to one experiment's students.

    ``experiment_id`` keeps the logins bound to a student profile that appears in any focal case
    or condition run of that experiment; other users drop out.
    """
    user_ids = None
    if experiment_id:
        student_ids = await ExperimentRepository(db).list_student_ids_for_experiment(experiment_id)
        user_ids = set(await LearnerRepository().list_user_ids_for_student_ids(db, student_ids))
    users, total = await UserRepository().page_of_users(
        db, role=role, user_ids=user_ids, request=request
    )
    items = [
        user_summary(user.id, user.auth_id, user.email, user.full_name, user.role, user.created_at)
        for user in users
    ]
    return Page.of(items, total, request)


class UserCreatedResponse(UserSummaryResponse):
    #: The new account's access code, shown only in this response.
    access_code: str | None = None


@router.post("/users", response_model=UserCreatedResponse)
async def create_user(
    payload: UserCreateRequest,
    store: UserOnboardingStore = Depends(user_onboarding_store),
    grants: RoleGrants = Depends(role_grants),
    actor: Actor = Depends(requires(obj="auth/user:*", act="create")),
) -> UserCreatedResponse:
    """Onboard a user with role-driven side effects.

    ``rater`` also creates an ``EvaluationRater`` row linked to the user, so
    the new user immediately has a rater profile for assignments.
    ``student`` requires ``student_id`` and binds the login to that existing
    StudentProfile, so the student signs in and submits as one identity.
    ``researcher`` / ``admin`` / ``teacher`` create no extra rows (a teacher's
    workspace is assigned separately under Setup).
    """
    if not may_manage(actor.role, payload.role):
        raise HTTPException(403, f"you cannot create a {payload.role} account")
    try:
        user = await onboard_user(
            UserOnboardingCommand(
                access_code=payload.access_code,
                email=str(payload.email),
                full_name=payload.full_name,
                role=payload.role,
                student_id=payload.student_id,
            ),
            store=store,
            role_grants=grants,
        )
    except UserOnboardingError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail) from error

    summary = user_summary(
        user.id,
        user.auth_id,
        user.email,
        user.full_name,
        user.role,
        user.created_at,
        rater_id=user.rater_id,
        student_id=user.student_id,
    )
    return UserCreatedResponse(**summary.model_dump(), access_code=user.access_code)


# ``ROLE_RESEARCH_MANAGER``, ``ROLE_TEACHER``, ``ROLE_ADMIN`` referenced via
# Literal above for OpenAPI; bind them here so the import order is intentional.
_ = (ROLE_RESEARCH_MANAGER, ROLE_TEACHER, ROLE_ADMIN)
