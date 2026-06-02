from __future__ import annotations

from typing import NoReturn

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.responses import FileResponse
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.artefacts.core.api.schemas import (
    ArtefactApproveRequest,
    ArtefactBuildJobCreateRequest,
    ArtefactBuildJobResponse,
    ArtefactExportResponse,
    ArtefactPlanBatchCreateRequest,
    ArtefactPlanBatchResponse,
    ArtefactPlanCreateRequest,
    ArtefactPlanResponse,
    ArtefactResponse,
    BasePackEnsureRequest,
)
from app.domains.artefacts.core.application.build_jobs import (
    ArtefactLifecycleError,
    ArtefactLifecycleManager,
)
from app.domains.artefacts.core.application.job_runner import ArtefactJobRunner
from app.domains.artefacts.core.application.service import ArtefactApplicationError
from app.domains.artefacts.core.deps import get_artefact_job_runner
from app.domains.artefacts.core.domain.types import ArtefactScope, ArtefactType
from app.domains.artefacts.core.infrastructure.models import (
    Artefact,
    ArtefactBuildJob,
    ArtefactPlan,
)
from app.domains.artefacts.types.post_class_review_pack.application.service import (
    PostClassReviewPackApplicationError,
    PostClassReviewPackPlanService,
)
from app.infra.redis_client import get_async_redis_client

router = APIRouter(prefix="/artefacts/post-class-review-packs", tags=["post-class-review-packs"])


def _raise_http_error(error: Exception) -> NoReturn:
    status_code = getattr(error, "status_code", None)
    if isinstance(status_code, int):
        raise HTTPException(
            status_code=status_code,
            detail=getattr(error, "detail", None),
        ) from error
    raise error


def _plan_response(plan: ArtefactPlan) -> ArtefactPlanResponse:
    return ArtefactPlanResponse(
        artefact_plan_id=plan.artefact_plan_id,
        artefact_type=ArtefactType(plan.artefact_type),
        scope=ArtefactScope(plan.scope),
        plan_version_id=plan.plan_version_id,
        learner_id=plan.student_id,
        status=plan.status,
        plan=plan.plan_json,
        created_at=plan.created_at,
    )


def _job_response(job: ArtefactBuildJob) -> ArtefactBuildJobResponse:
    return ArtefactBuildJobResponse(
        artefact_build_job_id=job.artefact_build_job_id,
        artefact_type=ArtefactType(job.artefact_type),
        scope=ArtefactScope(job.scope),
        plan_version_id=job.plan_version_id,
        artefact_plan_id=job.source_artefact_plan_id,
        artefact_id=job.artefact_id,
        learner_id=job.student_id,
        batch_id=job.batch_id,
        status=job.status,
        error_message=job.error_message,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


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


def _status_channel(*, plan_version_id: str | None, batch_id: str | None) -> str:
    if batch_id:
        return f"artefact_jobs:batch:{batch_id}"
    if plan_version_id:
        return f"artefact_jobs:{plan_version_id}"
    return "artefact_jobs"


@router.post("/plans", response_model=ArtefactPlanResponse)
async def create_review_pack_plan(
    payload: ArtefactPlanCreateRequest,
    db: AsyncSession = Depends(get_db),
) -> ArtefactPlanResponse:
    if payload.artefact_type != ArtefactType.POST_CLASS_REVIEW_PACK:
        raise HTTPException(status_code=422, detail="artefact_type_not_supported")
    service = PostClassReviewPackPlanService()
    try:
        plan = await service.create_learner_plan(
            db=db,
            learner_id=payload.learner_id,
            plan_version_id=payload.plan_version_id,
            diagnostic_id=payload.diagnostic_id,
        )
    except PostClassReviewPackApplicationError as error:
        _raise_http_error(error)
    return _plan_response(plan)


@router.get("/plans/{artefact_plan_id}", response_model=ArtefactPlanResponse)
async def get_review_pack_plan(
    artefact_plan_id: str,
    db: AsyncSession = Depends(get_db),
) -> ArtefactPlanResponse:
    service = PostClassReviewPackPlanService()
    try:
        plan = await service.get_learner_plan(db=db, artefact_plan_id=artefact_plan_id)
    except PostClassReviewPackApplicationError as error:
        _raise_http_error(error)
    return _plan_response(plan)


@router.post("/plans/batches", response_model=ArtefactPlanBatchResponse)
async def create_review_pack_plan_batch(
    payload: ArtefactPlanBatchCreateRequest,
    db: AsyncSession = Depends(get_db),
) -> ArtefactPlanBatchResponse:
    if payload.artefact_type != ArtefactType.POST_CLASS_REVIEW_PACK:
        raise HTTPException(status_code=422, detail="artefact_type_not_supported")
    service = PostClassReviewPackPlanService()
    try:
        batch = await service.create_plan_batch(
            db=db,
            plan_version_id=payload.plan_version_id,
            learner_ids=payload.learner_ids,
            grade=payload.grade,
            track=payload.track,
            field_of_study=payload.field_of_study,
            class_id=payload.class_id,
            max_retries=payload.max_retries,
        )
    except PostClassReviewPackApplicationError as error:
        _raise_http_error(error)
    return ArtefactPlanBatchResponse(
        batch_id=batch.batch_id,
        plan_version_id=batch.plan_version_id,
        artefact_type=ArtefactType.POST_CLASS_REVIEW_PACK,
        learner_ids=batch.learner_ids,
        artefact_plan_ids=batch.artefact_plan_ids,
        artefact_build_job_ids=batch.artefact_build_job_ids,
        job_count=batch.job_count,
    )


@router.post("/jobs", response_model=ArtefactBuildJobResponse)
async def create_review_pack_build_job(
    payload: ArtefactBuildJobCreateRequest,
    db: AsyncSession = Depends(get_db),
    runner: ArtefactJobRunner = Depends(get_artefact_job_runner),
) -> ArtefactBuildJobResponse:
    if payload.artefact_type != ArtefactType.POST_CLASS_REVIEW_PACK:
        raise HTTPException(status_code=422, detail="artefact_type_not_supported")
    manager = ArtefactLifecycleManager(runner=runner)
    try:
        job = await manager.create_build_job(
            db=db,
            plan_version_id=payload.plan_version_id,
            artefact_plan_id=payload.artefact_plan_id,
            run_sync=payload.run_sync,
            allow_unapproved=payload.allow_unapproved,
            max_retries=payload.max_retries,
        )
    except ArtefactLifecycleError as error:
        _raise_http_error(error)
    return _job_response(job)


@router.get("/jobs/{artefact_build_job_id}", response_model=ArtefactBuildJobResponse)
async def get_review_pack_build_job(
    artefact_build_job_id: str,
    db: AsyncSession = Depends(get_db),
) -> ArtefactBuildJobResponse:
    manager = ArtefactLifecycleManager()
    try:
        job = await manager.get_build_job(db=db, artefact_build_job_id=artefact_build_job_id)
    except ArtefactLifecycleError as error:
        _raise_http_error(error)
    return _job_response(job)


@router.get("/jobs", response_model=list[ArtefactBuildJobResponse])
async def list_review_pack_build_jobs(
    plan_version_id: str | None = None,
    batch_id: str | None = None,
    status: str | None = None,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
) -> list[ArtefactBuildJobResponse]:
    manager = ArtefactLifecycleManager()
    jobs = await manager.list_build_jobs(
        db=db,
        plan_version_id=plan_version_id,
        batch_id=batch_id,
        status=status,
        limit=limit,
    )
    return [_job_response(job) for job in jobs]


@router.websocket("/jobs/ws")
async def review_pack_jobs_ws(websocket: WebSocket) -> None:
    await websocket.accept()
    channel = _status_channel(
        plan_version_id=websocket.query_params.get("plan_version_id"),
        batch_id=websocket.query_params.get("batch_id"),
    )
    client = get_async_redis_client()
    pubsub = client.pubsub()
    await pubsub.subscribe(channel)
    try:
        async for message in pubsub.listen():
            if message.get("type") == "message":
                await websocket.send_text(message.get("data"))
    except WebSocketDisconnect:
        pass
    finally:
        await pubsub.unsubscribe(channel)
        await pubsub.close()
        await client.close()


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
    missing) and return it for teacher review/revision/approval (step 4a)."""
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
