from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from fastapi.concurrency import run_in_threadpool
from fastapi.responses import FileResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.compiler.deps import get_compiler_job_runner, get_compiler_service
from app.domains.compiler.models.compiler import CompilerJob, TutoringPack
from app.domains.compiler.schemas import (
    CompilerJobCreateRequest,
    CompilerJobListResponse,
    CompilerJobResponse,
    CompilerJobStatusResponse,
    PackExportResponse,
    PackResponse,
    PackSummaryResponse,
)
from app.domains.compiler.services.compiler_service import CompilerService
from app.domains.compiler.services.job_runner import CompilerJobRunner
from app.domains.compiler.services.status_publisher import publish_job_status
from app.domains.compiler.tasks import run_compiler_job
from app.domains.personalization.models.personalization import TutoringProgram
from app.domains.plans.models.plans import PlanVersion
from app.infra.redis_client import get_async_redis_client

router = APIRouter(prefix="/compiler", tags=["compiler"])


def _job_response(job: CompilerJob) -> CompilerJobResponse:
    return CompilerJobResponse(
        job_id=job.job_id,
        plan_version_id=job.plan_version_id,
        status=job.status,
        pack_id=job.pack_id,
        student_id=job.student_id,
        program_id=job.program_id,
        batch_id=job.batch_id,
        error_message=job.error_message,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


def _job_list_response(job: CompilerJob) -> CompilerJobListResponse:
    return CompilerJobListResponse(
        job_id=job.job_id,
        plan_version_id=job.plan_version_id,
        status=job.status,
        pack_id=job.pack_id,
        student_id=job.student_id,
        program_id=job.program_id,
        batch_id=job.batch_id,
        error_message=job.error_message,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


@router.post("/jobs", response_model=CompilerJobResponse)
async def create_job(
    payload: CompilerJobCreateRequest,
    db: AsyncSession = Depends(get_db),
    runner: CompilerJobRunner = Depends(get_compiler_job_runner),
) -> CompilerJobResponse:
    result = await db.execute(
        select(PlanVersion).filter(PlanVersion.version_id == payload.plan_version_id)
    )
    plan_version = result.scalars().first()
    if plan_version is None:
        raise HTTPException(status_code=404, detail="plan_version_not_found")

    if not payload.allow_unapproved and plan_version.status != "approved":
        raise HTTPException(status_code=409, detail="plan_version_not_approved")

    program_id = payload.program_id
    student_id = payload.student_id
    batch_id = payload.batch_id
    if program_id:
        prog_result = await db.execute(
            select(TutoringProgram).filter(TutoringProgram.program_id == program_id)
        )
        program = prog_result.scalars().first()
        if program is None:
            raise HTTPException(status_code=404, detail="program_not_found")
        if program.plan_version_id != payload.plan_version_id:
            raise HTTPException(status_code=409, detail="program_plan_version_mismatch")
        if student_id is None:
            student_id = program.student_id

    job_id = f"CJ-{uuid.uuid4().hex[:12]}"
    # Determine job_type based on whether personalization context is present
    job_type = "personalized" if program_id else "generic"
    job = CompilerJob(
        job_id=job_id,
        plan_version_id=payload.plan_version_id,
        status="queued",
        job_type=job_type,
        attempts=0,
        student_id=student_id,
        program_id=program_id,
        batch_id=batch_id,
        run_metadata={
            "requested_at": datetime.now(timezone.utc).isoformat(),
            "run_sync": payload.run_sync,
            "max_retries": payload.max_retries,
        },
    )
    db.add(job)
    await db.commit()
    await db.refresh(job)
    publish_job_status(job)

    if payload.run_sync:
        job = await runner.run(
            db,
            job,
            max_retries=payload.max_retries,
            status_callback=publish_job_status,
        )
    else:
        try:
            run_compiler_job.delay(job.job_id, payload.max_retries)
        except Exception as exc:
            raise HTTPException(status_code=503, detail="redis_unavailable") from exc

    return _job_response(job)


@router.get("/jobs/{job_id}", response_model=CompilerJobStatusResponse)
async def get_job(job_id: str, db: AsyncSession = Depends(get_db)) -> CompilerJobStatusResponse:
    result = await db.execute(select(CompilerJob).filter(CompilerJob.job_id == job_id))
    job = result.scalars().first()
    if job is None:
        raise HTTPException(status_code=404, detail="job_not_found")

    return CompilerJobStatusResponse(
        job_id=job.job_id,
        plan_version_id=job.plan_version_id,
        status=job.status,
        pack_id=job.pack_id,
        student_id=job.student_id,
        program_id=job.program_id,
        batch_id=job.batch_id,
        error_message=job.error_message,
        created_at=job.created_at,
        updated_at=job.updated_at,
    )


@router.get("/jobs", response_model=list[CompilerJobListResponse])
async def list_jobs(
    plan_version_id: str | None = None,
    batch_id: str | None = None,
    status: str | None = None,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
) -> list[CompilerJobListResponse]:
    stmt = select(CompilerJob)
    if plan_version_id:
        stmt = stmt.filter(CompilerJob.plan_version_id == plan_version_id)
    if batch_id:
        stmt = stmt.filter(CompilerJob.batch_id == batch_id)
    if status:
        stmt = stmt.filter(CompilerJob.status == status)
    stmt = stmt.order_by(CompilerJob.created_at.desc()).limit(limit)

    result = await db.execute(stmt)
    jobs = result.scalars().all()
    return [_job_list_response(job) for job in jobs]


@router.websocket("/ws/jobs")
async def compiler_jobs_ws(websocket: WebSocket) -> None:
    await websocket.accept()
    plan_version_id = websocket.query_params.get("plan_version_id")
    batch_id = websocket.query_params.get("batch_id")
    channel = "compiler_jobs"
    if batch_id:
        channel = f"personalization:{batch_id}"
    elif plan_version_id:
        channel = f"compiler_jobs:{plan_version_id}"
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


@router.get("/packs/{pack_id}", response_model=PackResponse)
async def get_pack(pack_id: str, db: AsyncSession = Depends(get_db)) -> PackResponse:
    result = await db.execute(select(TutoringPack).filter(TutoringPack.pack_id == pack_id))
    pack = result.scalars().first()
    if pack is None:
        raise HTTPException(status_code=404, detail="pack_not_found")

    return PackResponse(
        pack_id=pack.pack_id,
        plan_version_id=pack.plan_version_id,
        student_id=pack.student_id,
        program_id=pack.program_id,
        manifest=pack.manifest_json,
        artifact_refs=pack.artifact_refs,
        created_at=pack.created_at,
    )


@router.get("/packs", response_model=list[PackSummaryResponse])
async def list_packs(
    student_id: str | None = None,
    limit: int = 50,
    db: AsyncSession = Depends(get_db),
) -> list[PackSummaryResponse]:
    if not student_id:
        raise HTTPException(status_code=400, detail="student_id_required")

    result = await db.execute(
        select(TutoringPack)
        .filter(TutoringPack.student_id == student_id)
        .order_by(TutoringPack.created_at.desc())
        .limit(limit)
    )
    packs = result.scalars().all()
    response: list[PackSummaryResponse] = []
    for pack in packs:
        manifest = pack.manifest_json or {}
        response.append(
            PackSummaryResponse(
                pack_id=pack.pack_id,
                plan_version_id=pack.plan_version_id,
                student_id=pack.student_id,
                subject=manifest.get("subject"),
                track=manifest.get("track"),
                grade=manifest.get("grade"),
                term=manifest.get("term"),
                week=manifest.get("week"),
                topic=manifest.get("topic"),
                subtopic=manifest.get("subtopic"),
                created_at=pack.created_at,
            )
        )
    return response


@router.get("/packs/by-plan-version/{plan_version_id}", response_model=PackResponse)
async def get_pack_by_plan_version(
    plan_version_id: str, db: AsyncSession = Depends(get_db)
) -> PackResponse:
    result = await db.execute(
        select(TutoringPack)
        .filter(TutoringPack.plan_version_id == plan_version_id)
        .order_by(TutoringPack.created_at.desc())
    )
    pack = result.scalars().first()
    if pack is None:
        raise HTTPException(status_code=404, detail="pack_not_found")

    return PackResponse(
        pack_id=pack.pack_id,
        plan_version_id=pack.plan_version_id,
        student_id=pack.student_id,
        program_id=pack.program_id,
        manifest=pack.manifest_json,
        artifact_refs=pack.artifact_refs,
        created_at=pack.created_at,
    )


@router.post("/packs/{pack_id}/export", response_model=PackExportResponse)
async def export_pack(
    pack_id: str,
    db: AsyncSession = Depends(get_db),
    compiler_service: CompilerService = Depends(get_compiler_service),
) -> PackExportResponse:
    result = await db.execute(select(TutoringPack).filter(TutoringPack.pack_id == pack_id))
    pack = result.scalars().first()
    if pack is None:
        raise HTTPException(status_code=404, detail="pack_not_found")

    pack = await compiler_service.export_pack(db, pack)
    return PackExportResponse(pack_id=pack.pack_id, artifact_refs=pack.artifact_refs or {})


@router.get("/packs/{pack_id}/download")
async def download_pack(
    pack_id: str,
    db: AsyncSession = Depends(get_db),
    compiler_service: CompilerService = Depends(get_compiler_service),
) -> FileResponse:
    result = await db.execute(select(TutoringPack).filter(TutoringPack.pack_id == pack_id))
    pack = result.scalars().first()
    if pack is None:
        raise HTTPException(status_code=404, detail="pack_not_found")

    manifest_path = None
    if pack.artifact_refs:
        manifest_path = pack.artifact_refs.get("manifest_path")
        if manifest_path and not Path(manifest_path).exists():
            manifest_path = None

    if manifest_path is None:
        pack = await compiler_service.export_pack(db, pack)
        manifest_path = pack.artifact_refs.get("manifest_path")

    if manifest_path is None:
        raise HTTPException(status_code=500, detail="export_failed")

    return FileResponse(
        manifest_path,
        media_type="application/json",
        filename=f"{pack_id}.json",
    )
