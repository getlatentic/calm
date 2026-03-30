"""Personalization routes — programs and batch compilation."""
from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.assessments.models import ExitTicketSubmission
from app.domains.compiler.models.compiler import CompilerJob
from app.domains.compiler.services.status_publisher import publish_job_status
from app.domains.compiler.tasks import run_compiler_job
from app.domains.personalization.models import PersonalizationProgram
from app.domains.personalization.schemas import (
    BatchPersonalizationRequest,
    BatchPersonalizationResponse,
    PersonalizationProgramResponse,
    ProgramGenerateRequest,
)
from app.domains.personalization.services.program_service import PersonalizationService
from app.domains.plans.models.plans import PlanVersion
from app.domains.students.models.student import StudentProfile
from app.infra.redis_client import get_async_redis_client

router = APIRouter(prefix="/personalization", tags=["personalization"])


@router.post("/programs", response_model=PersonalizationProgramResponse)
async def generate_program(
    payload: ProgramGenerateRequest,
    db: AsyncSession = Depends(get_db),
) -> PersonalizationProgramResponse:
    result = await db.execute(
        select(StudentProfile).filter(StudentProfile.student_id == payload.student_id)
    )
    student = result.scalars().first()
    if student is None:
        raise HTTPException(status_code=404, detail="student_not_found")

    result = await db.execute(
        select(PlanVersion).filter(PlanVersion.version_id == payload.plan_version_id)
    )
    plan_version = result.scalars().first()
    if plan_version is None:
        raise HTTPException(status_code=404, detail="plan_version_not_found")

    diagnostic = None
    if payload.diagnostic_id:
        result = await db.execute(
            select(ExitTicketSubmission).filter(
                ExitTicketSubmission.diagnostic_id == payload.diagnostic_id
            )
        )
        diagnostic = result.scalars().first()
        if diagnostic is None:
            raise HTTPException(status_code=404, detail="diagnostic_not_found")
        if diagnostic.student_id != payload.student_id:
            raise HTTPException(status_code=409, detail="diagnostic_student_mismatch")
        if diagnostic.plan_version_id != payload.plan_version_id:
            raise HTTPException(status_code=409, detail="diagnostic_plan_version_mismatch")

    service = PersonalizationService()
    try:
        program_ir = service.generate_program_ir(
            student_id=payload.student_id,
            plan_version_id=payload.plan_version_id,
            student_profile={
                "field_of_study": student.field_of_study,
                "trade_subject": student.trade_subject,
                "field_core_subjects": student.field_core_subjects,
                "language_level": student.language_level,
                "pace_preference": student.pace_preference,
                "time_budget_minutes": student.time_budget_minutes,
            },
            session_plan=plan_version.session_plan or {},
            diagnostic_id=payload.diagnostic_id,
            diagnostic_results=diagnostic.results_json if diagnostic else None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    program = PersonalizationProgram(
        program_id=program_ir["program_id"],
        student_id=payload.student_id,
        plan_version_id=payload.plan_version_id,
        program_ir_json=program_ir,
        status="draft",
    )
    db.add(program)
    await db.commit()
    await db.refresh(program)

    return PersonalizationProgramResponse(
        program_id=program.program_id,
        student_id=program.student_id,
        plan_version_id=program.plan_version_id,
        status=program.status,
        program_ir=program.program_ir_json,
        created_at=program.created_at,
    )


@router.get("/programs/{program_id}", response_model=PersonalizationProgramResponse)
async def get_program(
    program_id: str,
    db: AsyncSession = Depends(get_db),
) -> PersonalizationProgramResponse:
    result = await db.execute(
        select(PersonalizationProgram).filter(
            PersonalizationProgram.program_id == program_id
        )
    )
    program = result.scalars().first()
    if program is None:
        raise HTTPException(status_code=404, detail="program_not_found")

    return PersonalizationProgramResponse(
        program_id=program.program_id,
        student_id=program.student_id,
        plan_version_id=program.plan_version_id,
        status=program.status,
        program_ir=program.program_ir_json,
        created_at=program.created_at,
    )


@router.post("/batches", response_model=BatchPersonalizationResponse)
async def create_personalization_batch(
    payload: BatchPersonalizationRequest,
    db: AsyncSession = Depends(get_db),
) -> BatchPersonalizationResponse:
    result = await db.execute(
        select(PlanVersion).filter(PlanVersion.version_id == payload.plan_version_id)
    )
    plan_version = result.scalars().first()
    if plan_version is None:
        raise HTTPException(status_code=404, detail="plan_version_not_found")
    if plan_version.status != "approved":
        raise HTTPException(status_code=409, detail="plan_version_not_approved")

    stmt = select(StudentProfile)
    if payload.student_ids:
        stmt = stmt.filter(StudentProfile.student_id.in_(payload.student_ids))
    if payload.grade:
        stmt = stmt.filter(StudentProfile.grade == payload.grade)
    if payload.track:
        stmt = stmt.filter(StudentProfile.track == payload.track)
    if payload.class_id:
        stmt = stmt.filter(StudentProfile.class_id == payload.class_id)
    if payload.field_of_study:
        stmt = stmt.filter(StudentProfile.field_of_study == payload.field_of_study)

    stmt = stmt.order_by(StudentProfile.created_at.desc())
    result = await db.execute(stmt)
    students = result.scalars().all()
    if not students:
        raise HTTPException(status_code=404, detail="no_students_found")

    batch_id = f"PB-{uuid.uuid4().hex[:12]}"
    job_ids: list[str] = []
    jobs: list[CompilerJob] = []
    student_ids: list[str] = []
    service = PersonalizationService()
    for student in students:
        program_ir = service.generate_program_ir(
            student_id=student.student_id,
            plan_version_id=payload.plan_version_id,
            student_profile={
                "field_of_study": student.field_of_study,
                "trade_subject": student.trade_subject,
                "field_core_subjects": student.field_core_subjects,
                "language_level": student.language_level,
                "pace_preference": student.pace_preference,
                "time_budget_minutes": student.time_budget_minutes,
            },
            session_plan=plan_version.session_plan or {},
        )
        program = PersonalizationProgram(
            program_id=program_ir["program_id"],
            student_id=student.student_id,
            plan_version_id=payload.plan_version_id,
            program_ir_json=program_ir,
            status="draft",
        )
        job_id = f"CJ-{uuid.uuid4().hex[:12]}"
        job = CompilerJob(
            job_id=job_id,
            plan_version_id=payload.plan_version_id,
            status="queued",
            job_type="personalized",
            attempts=0,
            student_id=student.student_id,
            program_id=program.program_id,
            batch_id=batch_id,
            run_metadata={
                "requested_at": datetime.now(timezone.utc).isoformat(),
                "source": "personalization_batch",
                "max_retries": payload.max_retries,
            },
        )
        db.add(program)
        db.add(job)
        jobs.append(job)
        job_ids.append(job_id)
        student_ids.append(student.student_id)

    await db.commit()

    for job in jobs:
        publish_job_status(job)

    try:
        for job_id in job_ids:
            run_compiler_job.delay(job_id, payload.max_retries)
    except Exception as exc:
        raise HTTPException(status_code=503, detail="queue_unavailable") from exc

    return BatchPersonalizationResponse(
        batch_id=batch_id,
        plan_version_id=payload.plan_version_id,
        job_count=len(job_ids),
        student_ids=student_ids,
        job_ids=job_ids,
    )


@router.websocket("/ws/batches/{batch_id}")
async def personalization_batch_ws(websocket: WebSocket, batch_id: str) -> None:
    await websocket.accept()
    client = get_async_redis_client()
    pubsub = client.pubsub()
    channel = f"personalization:{batch_id}"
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
