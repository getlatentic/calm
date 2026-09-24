"""Draft a lesson note from a plan, read it, and approve it through the artefact gate."""

from __future__ import annotations

from typing import NoReturn

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.artefacts.core.api.schemas import (
    ApprovePackRequest,
    ArtefactResponse,
    BasePackEnsureRequest,
)
from app.domains.artefacts.core.application.build_jobs import ArtefactLifecycleError
from app.domains.artefacts.core.application.service import ArtefactApplicationError
from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.domains.artefacts.core.infrastructure.wiring import build_lifecycle_manager
from app.domains.artefacts.types.lesson_note_draft.application.service import (
    LessonNoteDraftError,
)
from app.domains.artefacts.types.lesson_note_draft.application.store import StoredDraft
from app.domains.artefacts.types.lesson_note_draft.infrastructure.repository import (
    SqlAlchemyLessonNoteDrafts,
)
from app.domains.artefacts.types.lesson_note_draft.infrastructure.wiring import (
    build_lesson_note_draft_service,
)
from app.domains.artefacts.types.lesson_plan.application.ownership import (
    teacher_owns_plan_version,
)
from app.shared.auth import ROLE_TEACHER, Actor
from app.shared.authz import requires

router = APIRouter(prefix="/artefacts/lesson-note-drafts", tags=["lesson-note-drafts"])


def _raise(
    error: LessonNoteDraftError | ArtefactLifecycleError | ArtefactApplicationError,
) -> NoReturn:
    raise HTTPException(status_code=error.status_code, detail=error.detail) from error


async def _assert_owns_plan(actor: Actor, db: AsyncSession, plan_version_id: str) -> None:
    """A teacher drafts and approves only for a class and subject they teach."""
    if (
        actor.role == ROLE_TEACHER
        and actor.teacher_id is not None
        and not await teacher_owns_plan_version(
            db, teacher_id=actor.teacher_id, plan_version_id=plan_version_id
        )
    ):
        raise HTTPException(
            status_code=403,
            detail="You can only draft notes for a class + subject you teach.",
        )


def _response(draft: StoredDraft) -> ArtefactResponse:
    return ArtefactResponse(
        artefact_id=draft.artefact_id,
        artefact_type=ArtefactType(draft.artefact_type),
        scope=ArtefactScope(draft.scope),
        plan_version_id=draft.plan_version_id,
        manifest=draft.manifest,
        review_status=draft.review_status,
        reviewed_at=draft.reviewed_at,
        created_at=draft.created_at,
        version=draft.version,
    )


@router.post("", response_model=ArtefactResponse)
async def create_lesson_note_draft(
    payload: BasePackEnsureRequest,
    actor: Actor = Depends(requires(obj="material:*", act="create")),
    db: AsyncSession = Depends(get_db),
) -> ArtefactResponse:
    """Draft a lesson note from the plan version. It stays pending until approved."""
    await _assert_owns_plan(actor, db, payload.plan_version_id)
    try:
        draft = await build_lesson_note_draft_service().create(
            db=db, plan_version_id=payload.plan_version_id
        )
    except LessonNoteDraftError as error:
        _raise(error)
    return _response(draft)


@router.get("", response_model=ArtefactResponse | None)
async def latest_lesson_note_draft(
    plan_version_id: str,
    actor: Actor = Depends(requires(obj="material:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> ArtefactResponse | None:
    """The most recent draft for a plan version, or null when none has been made."""
    await _assert_owns_plan(actor, db, plan_version_id)
    draft = await SqlAlchemyLessonNoteDrafts().latest(db, plan_version_id)
    return _response(draft) if draft is not None else None


@router.get("/{artefact_id}", response_model=ArtefactResponse)
async def get_lesson_note_draft(
    artefact_id: str,
    actor: Actor = Depends(requires(obj="material:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> ArtefactResponse:
    draft = await SqlAlchemyLessonNoteDrafts().get(db, artefact_id)
    if draft is None:
        raise HTTPException(status_code=404, detail="lesson_note_draft_not_found")
    await _assert_owns_plan(actor, db, draft.plan_version_id)
    return _response(draft)


@router.post("/{artefact_id}/approve", response_model=ArtefactResponse)
async def approve_lesson_note_draft(
    artefact_id: str,
    payload: ApprovePackRequest | None = None,
    actor: Actor = Depends(requires(obj="material:*", act="approve")),
    db: AsyncSession = Depends(get_db),
) -> ArtefactResponse:
    """The teacher's approval. A stale ``expected_version`` is refused with 409."""
    draft = await SqlAlchemyLessonNoteDrafts().get(db, artefact_id)
    if draft is None:
        raise HTTPException(status_code=404, detail="lesson_note_draft_not_found")
    await _assert_owns_plan(actor, db, draft.plan_version_id)
    try:
        approved = await build_lifecycle_manager().approve_artefact(
            db=db,
            artefact_id=artefact_id,
            reviewed_by=actor.display_name,
            expected_version=payload.expected_version if payload else None,
        )
    except (ArtefactLifecycleError, ArtefactApplicationError) as error:
        _raise(error)
    return _response(approved)
