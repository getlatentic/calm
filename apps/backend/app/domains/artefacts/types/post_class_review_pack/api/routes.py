from __future__ import annotations

from typing import NoReturn

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.artefacts.core.api.schemas import (
    ArtefactApproveRequest,
    ArtefactExportResponse,
    ArtefactResponse,
    BasePackEnsureRequest,
    MissingPackStudentResponse,
    RegenerateStudentPackRequest,
    RegenerateStudentPackResponse,
    ReviewPackStatusResponse,
)
from app.domains.artefacts.core.application.build_jobs import (
    ArtefactLifecycleError,
    ArtefactLifecycleManager,
)
from app.domains.artefacts.core.application.service import ArtefactApplicationError
from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.domains.artefacts.core.infrastructure.models import Artefact

router = APIRouter(prefix="/artefacts/post-class-review-packs", tags=["post-class-review-packs"])


def _raise_http_error(error: Exception) -> NoReturn:
    status_code = getattr(error, "status_code", None)
    if isinstance(status_code, int):
        raise HTTPException(
            status_code=status_code,
            detail=getattr(error, "detail", None),
        ) from error
    raise error


def _artefact_response(artefact: Artefact) -> ArtefactResponse:
    return ArtefactResponse(
        artefact_id=artefact.artefact_id,
        artefact_type=ArtefactType(artefact.artefact_type),
        scope=ArtefactScope(artefact.scope),
        plan_version_id=artefact.plan_version_id,
        artefact_plan_id=artefact.source_artefact_plan_id,
        learner_id=artefact.student_id,
        manifest=artefact.manifest_json,
        artefact_refs=artefact.artefact_refs,
        review_status=artefact.review_status,
        reviewed_at=artefact.reviewed_at,
        created_at=artefact.created_at,
    )


@router.get("/pending", response_model=list[ArtefactResponse])
async def list_pending_review_packs(
    plan_version_id: str | None = None,
    limit: int = 100,
    db: AsyncSession = Depends(get_db),
) -> list[ArtefactResponse]:
    """Teacher review queue: per-student packs awaiting approval (optionally by lesson)."""
    manager = ArtefactLifecycleManager()
    artefacts = await manager.list_pending_learner_packs(
        db=db,
        plan_version_id=plan_version_id,
        limit=limit,
    )
    return [_artefact_response(artefact) for artefact in artefacts]


@router.post("/base", response_model=ArtefactResponse)
async def ensure_base_review_pack(
    payload: BasePackEnsureRequest,
    db: AsyncSession = Depends(get_db),
) -> ArtefactResponse:
    """Ensure the lesson's class-level base pack exists (generate as pending if
    missing) and return it for teacher review/revision/approval (step 4a).
    """
    # Lazy import: student_pack_service pulls in experiments.study_pack, whose eager
    # import at app boot trips the experiments<->artefacts circular import.
    from app.domains.artefacts.types.post_class_review_pack.application.student_pack_service import (  # noqa: E501
        StudentPackGenerationError,
        StudentPackGenerationService,
    )

    try:
        artefact = await StudentPackGenerationService().ensure_base_artefact(
            db=db, plan_version_id=payload.plan_version_id
        )
    except StudentPackGenerationError as error:
        raise HTTPException(status_code=404, detail=str(error)) from error
    return _artefact_response(artefact)


@router.get("/missing", response_model=list[MissingPackStudentResponse])
async def list_students_missing_pack(
    plan_version_id: str,
    db: AsyncSession = Depends(get_db),
) -> list[MissingPackStudentResponse]:
    """Students who submitted this lesson's exit assessment but have no pack yet
    (generation pending or failed) — the teacher's per-student regenerate queue.
    """
    # Lazy import: student_pack_service pulls in experiments.study_pack (boot cycle).
    from app.domains.artefacts.types.post_class_review_pack.application.student_pack_service import (  # noqa: E501
        StudentPackGenerationService,
    )

    rows = await StudentPackGenerationService().list_students_missing_pack(
        db=db, plan_version_id=plan_version_id
    )
    return [
        MissingPackStudentResponse(student_id=row["student_id"], full_name=row["full_name"])
        for row in rows
    ]


@router.post("/regenerate", response_model=RegenerateStudentPackResponse)
async def regenerate_student_pack(
    payload: RegenerateStudentPackRequest,
    db: AsyncSession = Depends(get_db),
) -> RegenerateStudentPackResponse:
    """(Re)generate a student's pack via the SAME spec worker that runs on submit.
    With a student_id, regenerates that one; without, regenerates every student that
    submitted but has no pack. Each enqueued pack lands as ``pending`` for review.
    """
    from app.domains.artefacts.types.post_class_review_pack.application.student_pack_service import (  # noqa: E501
        StudentPackGenerationService,
    )
    from app.domains.assessments.tasks import generate_student_pack

    if payload.student_id:
        targets = [payload.student_id]
    else:
        rows = await StudentPackGenerationService().list_students_missing_pack(
            db=db, plan_version_id=payload.plan_version_id
        )
        targets = [row["student_id"] for row in rows]

    for student_id in targets:
        generate_student_pack.delay(student_id, payload.plan_version_id)
    return RegenerateStudentPackResponse(
        plan_version_id=payload.plan_version_id, queued_student_ids=targets
    )


@router.get("/statuses", response_model=list[ReviewPackStatusResponse])
async def list_review_pack_statuses(
    learner_id: str,
    db: AsyncSession = Depends(get_db),
) -> list[ReviewPackStatusResponse]:
    """A learner's pack statuses (all states), without manifest content — so the student
    can be shown 'awaiting review' vs 'ready' without seeing an unapproved pack.
    """
    manager = ArtefactLifecycleManager()
    artefacts = await manager.list_learner_artefacts(
        db=db,
        learner_id=learner_id,
        plan_version_id=None,
        limit=200,
        review_status=None,
    )
    return [
        ReviewPackStatusResponse(
            plan_version_id=artefact.plan_version_id,
            review_status=artefact.review_status,
        )
        for artefact in artefacts
    ]


@router.get("/{artefact_id}", response_model=ArtefactResponse)
async def get_review_pack(
    artefact_id: str,
    db: AsyncSession = Depends(get_db),
) -> ArtefactResponse:
    manager = ArtefactLifecycleManager()
    try:
        artefact = await manager.get_artefact(db=db, artefact_id=artefact_id)
    except ArtefactLifecycleError as error:
        _raise_http_error(error)
    return _artefact_response(artefact)


@router.post("/{artefact_id}/approve", response_model=ArtefactResponse)
async def approve_review_pack(
    artefact_id: str,
    payload: ArtefactApproveRequest,
    db: AsyncSession = Depends(get_db),
) -> ArtefactResponse:
    """Approve a pending per-student pack so the student can see it."""
    manager = ArtefactLifecycleManager()
    try:
        artefact = await manager.approve_artefact(
            db=db, artefact_id=artefact_id, reviewed_by=payload.reviewed_by
        )
    except ArtefactLifecycleError as error:
        _raise_http_error(error)
    return _artefact_response(artefact)


@router.get("", response_model=list[ArtefactResponse])
async def list_review_packs(
    learner_id: str | None = None,
    plan_version_id: str | None = None,
    review_status: str | None = None,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
) -> list[ArtefactResponse]:
    # A learner's pack list is the student-facing surface: only approved packs are
    # shown. Pass review_status="all" to opt out (teacher/debug). The teacher review
    # queue uses GET /pending, not this route.
    resolved_status = review_status
    if learner_id and review_status is None:
        resolved_status = "approved"
    if resolved_status == "all":
        resolved_status = None
    manager = ArtefactLifecycleManager()
    artefacts = await manager.list_learner_artefacts(
        db=db,
        learner_id=learner_id,
        plan_version_id=plan_version_id,
        limit=limit,
        review_status=resolved_status,
    )
    return [_artefact_response(artefact) for artefact in artefacts]


@router.post("/{artefact_id}/export", response_model=ArtefactExportResponse)
async def export_review_pack(
    artefact_id: str,
    db: AsyncSession = Depends(get_db),
) -> ArtefactExportResponse:
    manager = ArtefactLifecycleManager()
    try:
        artefact = await manager.export_artefact(db=db, artefact_id=artefact_id)
    except (ArtefactLifecycleError, ArtefactApplicationError) as error:
        _raise_http_error(error)
    return ArtefactExportResponse(
        artefact_id=artefact.artefact_id,
        artefact_refs=artefact.artefact_refs or {},
    )


@router.get("/{artefact_id}/download")
async def download_review_pack(
    artefact_id: str,
    db: AsyncSession = Depends(get_db),
) -> FileResponse:
    manager = ArtefactLifecycleManager()
    try:
        artefact, manifest_path = await manager.resolve_download_manifest_path(
            db=db,
            artefact_id=artefact_id,
        )
    except (ArtefactLifecycleError, ArtefactApplicationError) as error:
        _raise_http_error(error)
    return FileResponse(
        manifest_path,
        media_type="application/json",
        filename=f"{artefact.artefact_id}.json",
    )
