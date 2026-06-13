from __future__ import annotations

import re
from typing import TYPE_CHECKING

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.artefacts.types.lesson_plan.api.schemas import (
    PlanApproveResponse,
    PlanGenerateRequest,
    PlanGenerateResponse,
    PlanManualEditRequest,
    PlanVersionSummary,
)
from app.domains.artefacts.types.lesson_plan.application.service import (
    GenerationFailedError,
    LessonPlanApplicationService,
    PlanLookupNotFoundError,
    PlanNotOwnedByTeacherError,
    PlanValidationError,
    PlanVersionNotFoundError,
    SessionNotFoundError,
)
from app.domains.artefacts.types.lesson_plan.drafting.deps import (
    get_lesson_generation_service,
    get_session_plan_validator,
)
from app.shared.auth import Actor
from app.shared.authz import requires

if TYPE_CHECKING:
    from app.domains.artefacts.types.lesson_plan.drafting.application.runtime import (
        LessonGenerationService,
    )
    from app.domains.artefacts.types.lesson_plan.drafting.validation.validator_service import (
        SessionPlanValidatorService,
    )

router = APIRouter(prefix="/artefacts/lesson-plans", tags=["lesson-plans"])


def get_lesson_plan_application_service(
    db: AsyncSession = Depends(get_db),
    generator: LessonGenerationService = Depends(get_lesson_generation_service),
    validator: SessionPlanValidatorService = Depends(get_session_plan_validator),
) -> LessonPlanApplicationService:
    return LessonPlanApplicationService(
        db=db,
        generator=generator,
        validator=validator,
    )


@router.post("/versions/{version_id}/approve", response_model=PlanApproveResponse)
async def approve_plan_version(
    version_id: str,
    actor: Actor = Depends(requires(obj="lesson_plan:*", act="freeze_plan")),
    service: LessonPlanApplicationService = Depends(get_lesson_plan_application_service),
) -> PlanApproveResponse:
    """Freeze (approve) a lesson plan.

    Gated to a signed-in teacher or research-manager; ``approved_by`` is the
    actor's real identity, not free text.
    """
    role_label = "teacher" if actor.role == "teacher" else "research manager"
    approved_by = f"{actor.display_name} ({role_label})"
    # A teacher may only freeze their own lesson (their class+subject+term); a
    # research-manager bypasses the ownership check (admin override).
    owner_teacher_id = actor.teacher_id if actor.role == "teacher" else None
    try:
        return await service.approve(
            version_id=version_id,
            approved_by=approved_by,
            owner_teacher_id=owner_teacher_id,
        )
    except PlanNotOwnedByTeacherError:
        raise HTTPException(
            status_code=403,
            detail="You can only approve a lesson plan for a class + subject you teach.",
        ) from None
    except PlanVersionNotFoundError:
        raise HTTPException(status_code=404, detail="plan_version_not_found") from None


@router.post("/{plan_or_version_id}/manual-edit", response_model=PlanGenerateResponse)
async def manual_edit_plan(
    plan_or_version_id: str,
    payload: PlanManualEditRequest,
    actor: Actor = Depends(requires(obj="lesson_plan:*", act="author_plan")),
    service: LessonPlanApplicationService = Depends(get_lesson_plan_application_service),
) -> PlanGenerateResponse:
    """Persist a teacher's hand-edit as a new chained draft version.

    Gated to a teacher who owns the lesson (research-manager bypasses). The whole
    edited plan is validated against ``SessionPlan``; a structural break returns
    422 with the field errors, not a 500.
    """
    owner_teacher_id = actor.teacher_id if actor.role == "teacher" else None
    try:
        return await service.manual_edit(
            plan_or_version_id=plan_or_version_id,
            edited_session_plan=payload.session_plan,
            owner_teacher_id=owner_teacher_id,
        )
    except PlanNotOwnedByTeacherError:
        raise HTTPException(
            status_code=403,
            detail="You can only edit a lesson plan for a class + subject you teach.",
        ) from None
    except PlanLookupNotFoundError:
        raise HTTPException(status_code=404, detail="plan_not_found") from None
    except PlanValidationError as error:
        raise HTTPException(status_code=422, detail=error.detail) from None


@router.post("/generate", response_model=PlanGenerateResponse)
async def generate_plan(
    payload: PlanGenerateRequest,
    service: LessonPlanApplicationService = Depends(get_lesson_plan_application_service),
) -> PlanGenerateResponse:
    try:
        return await service.generate(payload)
    except SessionNotFoundError:
        raise HTTPException(status_code=404, detail="session not found") from None
    except PlanValidationError as exc:
        raise HTTPException(status_code=422, detail=exc.detail) from exc
    except GenerationFailedError as exc:
        raise HTTPException(status_code=502, detail="generation_failed") from exc


@router.get("", response_model=list[PlanVersionSummary])
async def list_lesson_plan_versions(
    subject: str | None = None,
    track: str | None = None,
    grade: str | None = None,
    term: str | None = None,
    week: int | None = None,
    session_id: str | None = None,
    teacher_id: str | None = None,
    latest_only: bool = False,
    limit: int = Query(50, ge=1, le=200),
    service: LessonPlanApplicationService = Depends(get_lesson_plan_application_service),
) -> list[PlanVersionSummary]:
    return await service.list_versions(
        subject=subject,
        track=track,
        grade=grade,
        term=term,
        week=week,
        session_id=session_id,
        teacher_id=teacher_id,
        latest_only=latest_only,
        limit=limit,
    )


@router.get("/{plan_id}", response_model=PlanGenerateResponse)
async def get_lesson_plan(
    plan_id: str,
    service: LessonPlanApplicationService = Depends(get_lesson_plan_application_service),
) -> PlanGenerateResponse:
    try:
        return await service.get_plan(plan_id=plan_id)
    except PlanLookupNotFoundError:
        raise HTTPException(status_code=404, detail="plan not found") from None


@router.get("/{plan_id}/lesson-plan.pdf")
async def download_lesson_plan_pdf(
    plan_id: str,
    service: LessonPlanApplicationService = Depends(get_lesson_plan_application_service),
) -> Response:
    """Render the lesson plan to PDF (WeasyPrint), matching the pack/audit exports."""
    from app.domains.evaluation.application.worksheet_html.lesson_plan_renderer import (
        render_lesson_plan_pdf,
    )

    try:
        plan = await service.get_plan(plan_id=plan_id)
    except PlanLookupNotFoundError:
        raise HTTPException(status_code=404, detail="plan not found") from None
    session_plan = plan.session_plan.model_dump(mode="json")
    label = (
        session_plan.get("subtopic")
        or session_plan.get("topic")
        or "lesson-plan"
    )
    pdf_bytes = render_lesson_plan_pdf(session_plan, plan_label=f"v{plan_id}")
    slug = re.sub(r"[^a-z0-9]+", "-", str(label).lower()).strip("-") or "lesson-plan"
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{slug}-lesson-plan.pdf"'},
    )
