from __future__ import annotations

import uuid
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, Header, HTTPException, WebSocket, WebSocketDisconnect
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.compiler.models.compiler import CompilerJob
from app.domains.compiler.services.status_publisher import publish_job_status
from app.domains.compiler.tasks import run_compiler_job
from app.domains.personalization.models.personalization import (
    DiagnosticResult,
    StudentProfile,
    TutoringProgram,
)
from app.domains.personalization.models.structure import Class
from app.domains.personalization.models.core import GradeLevel
from app.domains.personalization.schemas import (
    BatchPersonalizationRequest,
    BatchPersonalizationResponse,
    DiagnosticCreateRequest,
    DiagnosticResponse,
    ProgramGenerateRequest,
    ProgramResponse,
    StudentCreateRequest,
    StudentResponse,
    ProgramResponse,
    StudentCreateRequest,
    StudentResponse,
    StudentUpdateRequest,
    PaginatedStudentResponse,
    SubjectCatalogResponse,

    WorkspaceResponse,
    ClassResponse,
    SchemeOfWorkResponse,
    SyllabusWeekResponse,
    SyllabusDayResponse,
    SyllabusWeekUpdateRequest,
    SyllabusDayCreateRequest,
    SyllabusDayUpdateRequest,
)
from app.domains.personalization.services.program_service import PersonalizationService
from app.domains.personalization.services.teacher_service import TeacherService
from app.domains.personalization.services.syllabus_service import SyllabusService
from app.domains.personalization.subject_catalog import load_subject_catalog
from app.domains.personalization.validators import validate_student_subject_profile
from app.domains.plans.models.plans import PlanVersion
from app.infra.redis_client import get_async_redis_client

router = APIRouter(prefix="/personalization", tags=["personalization"])


@router.get("/subjects", response_model=SubjectCatalogResponse)
async def get_subject_catalog() -> SubjectCatalogResponse:
    catalog = load_subject_catalog()
    return SubjectCatalogResponse(
        curriculum=catalog.get("curriculum"),
        subject_slots=catalog.get("subject_slots", {}),
        core_compulsory_subjects=catalog.get("core_compulsory_subjects", []),
        fields_of_study=catalog.get("fields_of_study", {}),
        trade_subjects=catalog.get("trade_subjects", []),
    )


@router.get("/teacher/workspaces", response_model=list[WorkspaceResponse])
async def list_teacher_workspaces(
    x_teacher_code: str | None = Header(default=None, alias="x-teacher-code"),
    db: AsyncSession = Depends(get_db),
) -> list[WorkspaceResponse]:
    if x_teacher_code:
        auth_id = f"code|{x_teacher_code}"
    else:
        auth_id = "auth0|synthetic-teacher-1"

    service = TeacherService()

    teacher = await service.get_teacher_by_auth(db, auth_id)
    if not teacher:
        return []

    courses = await service.get_workspaces_for_teacher(db, teacher.id)
    response = []
    for ws in courses:
        c_name = ws.course.name if ws.course else "Unknown Course"
        sub_name = ws.course.subject.name if ws.course and ws.course.subject else None
        sub_code = ws.course.subject.code if ws.course and ws.course.subject else None
        grade = ws.course.grade_level.name if ws.course and ws.course.grade_level else None

        response.append(
            WorkspaceResponse(
                id=ws.id,
                course_id=ws.course_id,
                name=f"{c_name} - {ws.term}" if ws.term else c_name,
                subject_name=sub_name,
                subject_code=sub_code,
                grade_level=grade,
                term=ws.term,
                is_primary=ws.is_primary,
                teacher_id=str(ws.teacher_id),
                settings=ws.settings,
                created_at=ws.created_at,
            )
        )
    return response


@router.get("/classes", response_model=list[ClassResponse])
async def list_classes(
    grade: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> list[ClassResponse]:
    stmt = select(Class, GradeLevel.name.label("grade_name")).join(
        GradeLevel, Class.grade_level_id == GradeLevel.id
    )
    if grade:
        stmt = stmt.filter(GradeLevel.name == grade)

    result = await db.execute(stmt)
    rows = result.all()

    return [
        ClassResponse(
            id=cls.id,
            name=cls.name,
            grade=grade_name
        )
        for cls, grade_name in rows
    ]


@router.post("/students", response_model=StudentResponse)
async def create_student(
    payload: StudentCreateRequest,
    db: AsyncSession = Depends(get_db),
) -> StudentResponse:
    # 1. Check if code exists
    result = await db.execute(
        select(StudentProfile).filter(StudentProfile.code == payload.code)
    )
    existing = result.scalars().first()
    if existing:
        raise HTTPException(status_code=409, detail="student_code_exists")

    errors = validate_student_subject_profile(
        field_of_study=payload.field_of_study,
        trade_subject=payload.trade_subject,
        field_core_subjects=payload.field_core_subjects,
    )
    if errors:
        raise HTTPException(status_code=422, detail={"errors": errors})

    # 2. Generate stable student_id
    generated_id = f"ST-{uuid.uuid4().hex[:8]}"

    student = StudentProfile(
        student_id=generated_id,
        code=payload.code,
        full_name=payload.full_name,
        grade=payload.grade,
        track=payload.track,
        class_id=payload.class_id,
        field_of_study=payload.field_of_study,
        trade_subject=payload.trade_subject,
        field_core_subjects=payload.field_core_subjects,
        language_level=payload.language_level,
        pace_preference=payload.pace_preference,
        time_budget_minutes=payload.time_budget_minutes,
    )
    db.add(student)
    await db.commit()
    await db.refresh(student)

    return StudentResponse(
        student_id=student.student_id,
        code=student.code,
        full_name=student.full_name,
        grade=student.grade,
        track=student.track,
        class_id=student.class_id,
        field_of_study=student.field_of_study,
        trade_subject=student.trade_subject,
        field_core_subjects=student.field_core_subjects,
        language_level=student.language_level,
        pace_preference=student.pace_preference,
        time_budget_minutes=student.time_budget_minutes,
        created_at=student.created_at,
    )


from app.domains.personalization.models.structure import Class

@router.get("/students", response_model=PaginatedStudentResponse)
async def list_students(
    grade: str | None = None,
    track: str | None = None,
    class_id: str | None = None,
    field_of_study: str | None = None,
    page: int = 1,
    page_size: int = 10,
    db: AsyncSession = Depends(get_db),
) -> PaginatedStudentResponse:
    stmt = select(StudentProfile, Class.name.label("class_name")).outerjoin(
        Class, StudentProfile.class_id == Class.id
    )
    if grade:
        stmt = stmt.filter(StudentProfile.grade == grade)
    if track:
        stmt = stmt.filter(StudentProfile.track == track)
    if class_id:
        stmt = stmt.filter(StudentProfile.class_id == class_id)
    if field_of_study:
        stmt = stmt.filter(StudentProfile.field_of_study == field_of_study)

    # Count total
    from sqlalchemy import func
    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = await db.scalar(count_stmt) or 0

    # Paginate
    stmt = stmt.order_by(StudentProfile.created_at.desc())
    stmt = stmt.offset((page - 1) * page_size).limit(page_size)
    
    result = await db.execute(stmt)
    rows = result.all()
    
    data = [
        StudentResponse(
            student_id=student.student_id,
            code=student.code,
            full_name=student.full_name,
            grade=student.grade,
            track=student.track,
            class_id=student.class_id,
            class_name=class_name,
            field_of_study=student.field_of_study,
            trade_subject=student.trade_subject,
            field_core_subjects=student.field_core_subjects,
            language_level=student.language_level,
            pace_preference=student.pace_preference,
            time_budget_minutes=student.time_budget_minutes,
            created_at=student.created_at,
        )
        for student, class_name in rows
    ]

    return PaginatedStudentResponse(
        data=data,
        total=total,
        page=page,
        page_size=page_size,
    )


@router.get("/students/{student_id}", response_model=StudentResponse)
async def get_student(
    student_id: str,
    db: AsyncSession = Depends(get_db),
) -> StudentResponse:
    stmt = select(StudentProfile, Class.name.label("class_name")).outerjoin(
        Class, StudentProfile.class_id == Class.id
    ).filter(
        or_(
            StudentProfile.student_id == student_id,
            StudentProfile.code == student_id
        )
    )

    result = await db.execute(stmt)
    row = result.first()
    if not row:
        raise HTTPException(status_code=404, detail="student_not_found")

    student, class_name = row
    return StudentResponse(
        student_id=student.student_id,
        code=student.code,
        full_name=student.full_name,
        grade=student.grade,
        track=student.track,
        class_id=student.class_id,
        class_name=class_name,
        field_of_study=student.field_of_study,
        trade_subject=student.trade_subject,
        field_core_subjects=student.field_core_subjects,
        language_level=student.language_level,
        pace_preference=student.pace_preference,
        time_budget_minutes=student.time_budget_minutes,
        created_at=student.created_at,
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
            plan_ir=plan_version.plan_ir_json or {},
        )
        program = TutoringProgram(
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


@router.put("/students/{student_id}", response_model=StudentResponse)
async def update_student(
    student_id: str,
    payload: StudentUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> StudentResponse:
    result = await db.execute(
        select(StudentProfile).filter(StudentProfile.student_id == student_id)
    )
    student = result.scalars().first()
    if student is None:
        raise HTTPException(status_code=404, detail="student_not_found")

    next_field_of_study = (
        payload.field_of_study if payload.field_of_study is not None else student.field_of_study
    )
    next_trade_subject = (
        payload.trade_subject if payload.trade_subject is not None else student.trade_subject
    )
    next_field_core_subjects = (
        payload.field_core_subjects
        if payload.field_core_subjects is not None
        else student.field_core_subjects
    )
    errors = validate_student_subject_profile(
        field_of_study=next_field_of_study,
        trade_subject=next_trade_subject,
        field_core_subjects=next_field_core_subjects,
    )
    if errors:
        raise HTTPException(status_code=422, detail={"errors": errors})

    if payload.full_name is not None:
        student.full_name = payload.full_name
    if payload.grade is not None:
        student.grade = payload.grade
    if payload.track is not None:
        student.track = payload.track
    if payload.class_id is not None:
        student.class_id = payload.class_id
    if payload.field_of_study is not None:
        student.field_of_study = payload.field_of_study
    if payload.trade_subject is not None:
        student.trade_subject = payload.trade_subject
    if payload.field_core_subjects is not None:
        student.field_core_subjects = payload.field_core_subjects
    if payload.language_level is not None:
        student.language_level = payload.language_level
    if payload.pace_preference is not None:
        student.pace_preference = payload.pace_preference
    if payload.time_budget_minutes is not None:
        student.time_budget_minutes = payload.time_budget_minutes

    await db.commit()
    await db.refresh(student)

    return StudentResponse(
        student_id=student.student_id,
        full_name=student.full_name,
        grade=student.grade,
        track=student.track,
        class_id=student.class_id,
        field_of_study=student.field_of_study,
        trade_subject=student.trade_subject,
        field_core_subjects=student.field_core_subjects,
        language_level=student.language_level,
        pace_preference=student.pace_preference,
        time_budget_minutes=student.time_budget_minutes,
        created_at=student.created_at,
    )


@router.post("/diagnostics", response_model=DiagnosticResponse)
async def create_diagnostic(
    payload: DiagnosticCreateRequest,
    db: AsyncSession = Depends(get_db),
) -> DiagnosticResponse:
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

    diagnostic_id = payload.diagnostic_id or f"DG-{uuid.uuid4().hex[:12]}"
    result = await db.execute(
        select(DiagnosticResult).filter(DiagnosticResult.diagnostic_id == diagnostic_id)
    )
    existing = result.scalars().first()
    if existing:
        raise HTTPException(status_code=409, detail="diagnostic_exists")

    diagnostic = DiagnosticResult(
        diagnostic_id=diagnostic_id,
        student_id=payload.student_id,
        plan_version_id=payload.plan_version_id,
        results_json=payload.results,
        created_at=datetime.now(timezone.utc),
    )
    db.add(diagnostic)
    await db.commit()
    await db.refresh(diagnostic)

    return DiagnosticResponse(
        diagnostic_id=diagnostic.diagnostic_id,
        student_id=diagnostic.student_id,
        plan_version_id=diagnostic.plan_version_id,
        created_at=diagnostic.created_at,
    )


@router.post("/programs", response_model=ProgramResponse)
async def generate_program(
    payload: ProgramGenerateRequest,
    db: AsyncSession = Depends(get_db),
) -> ProgramResponse:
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
            select(DiagnosticResult).filter(
                DiagnosticResult.diagnostic_id == payload.diagnostic_id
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
            plan_ir=plan_version.plan_ir_json or {},
            diagnostic_id=payload.diagnostic_id,
            diagnostic_results=diagnostic.results_json if diagnostic else None,
        )
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc

    program = TutoringProgram(
        program_id=program_ir["program_id"],
        student_id=payload.student_id,
        plan_version_id=payload.plan_version_id,
        program_ir_json=program_ir,
        status="draft",
    )
    db.add(program)
    await db.commit()
    await db.refresh(program)

    return ProgramResponse(
        program_id=program.program_id,
        student_id=program.student_id,
        plan_version_id=program.plan_version_id,
        status=program.status,
        program_ir=program.program_ir_json,
        created_at=program.created_at,
    )


@router.get("/programs/{program_id}", response_model=ProgramResponse)
async def get_program(
    program_id: str,
    db: AsyncSession = Depends(get_db),
) -> ProgramResponse:
    result = await db.execute(
        select(TutoringProgram).filter(TutoringProgram.program_id == program_id)
    )
    program = result.scalars().first()
    if program is None:
        raise HTTPException(status_code=404, detail="program_not_found")

    return ProgramResponse(
        program_id=program.program_id,
        student_id=program.student_id,
        plan_version_id=program.plan_version_id,
        status=program.status,
        program_ir=program.program_ir_json,
        created_at=program.created_at,
    )


@router.get("/schemes/{course_id}", response_model=SchemeOfWorkResponse)
async def get_scheme_for_course(
    course_id: uuid.UUID,
    term: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> SchemeOfWorkResponse:
    service = SyllabusService()
    scheme = await service.get_scheme_for_course(db, course_id, term=term)
    if not scheme:
        raise HTTPException(status_code=404, detail="scheme_not_found")

    return SchemeOfWorkResponse(
        id=scheme.id,
        course_id=scheme.course_id,
        term=scheme.term,
        year=scheme.year,
        created_at=scheme.created_at,
        weeks=[
            SyllabusWeekResponse(
                id=w.id,
                scheme_id=w.scheme_id,
                week_number=w.week_number,
                topic=w.topic,
                objectives=w.objectives,
                days=[
                    SyllabusDayResponse(
                        id=d.id,
                        week_id=d.week_id,
                        day_number=d.day_number,
                        sub_topic=d.sub_topic,
                        description=d.description,
                    )
                    for d in w.days
                ],
            )
            for w in scheme.weeks
        ],
    )


@router.get("/weeks/{scheme_id}", response_model=list[SyllabusWeekResponse])
async def list_weeks(
    scheme_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> list[SyllabusWeekResponse]:
    service = SyllabusService()
    weeks = await service.get_weeks_for_scheme(db, scheme_id)
    return [
        SyllabusWeekResponse(
            id=w.id,
            scheme_id=w.scheme_id,
            week_number=w.week_number,
            topic=w.topic,
            objectives=w.objectives,
            days=[
                SyllabusDayResponse(
                    id=d.id,
                    week_id=d.week_id,
                    day_number=d.day_number,
                    sub_topic=d.sub_topic,
                    description=d.description,
                )
                for d in w.days
            ],
        )
        for w in weeks
    ]


@router.put("/weeks/{week_id}", response_model=SyllabusWeekResponse)
async def update_week(
    week_id: uuid.UUID,
    payload: SyllabusWeekUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> SyllabusWeekResponse:
    service = SyllabusService()
    week = await service.update_week(db, week_id, payload)
    if not week:
        raise HTTPException(status_code=404, detail="week_not_found")

    return SyllabusWeekResponse(
        id=week.id,
        scheme_id=week.scheme_id,
        week_number=week.week_number,
        topic=week.topic,
        objectives=week.objectives,
        days=[
            SyllabusDayResponse(
                id=d.id,
                week_id=d.week_id,
                day_number=d.day_number,
                sub_topic=d.sub_topic,
                description=d.description,
            )
            for d in week.days
        ],
    )


@router.post("/weeks/{week_id}/days", response_model=SyllabusDayResponse)
async def create_day(
    week_id: uuid.UUID,
    payload: SyllabusDayCreateRequest,
    db: AsyncSession = Depends(get_db),
) -> SyllabusDayResponse:
    service = SyllabusService()
    try:
        day = await service.add_day_to_week(db, week_id, payload)
    except Exception:
        raise HTTPException(status_code=404, detail="week_not_found_or_error")

    return SyllabusDayResponse(
        id=day.id,
        week_id=day.week_id,
        day_number=day.day_number,
        sub_topic=day.sub_topic,
        description=day.description,
    )


@router.put("/days/{day_id}", response_model=SyllabusDayResponse)
async def update_day(
    day_id: uuid.UUID,
    payload: SyllabusDayUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> SyllabusDayResponse:
    service = SyllabusService()
    day = await service.update_day(db, day_id, payload)
    if not day:
        raise HTTPException(status_code=404, detail="day_not_found")

    return SyllabusDayResponse(
        id=day.id,
        week_id=day.week_id,
        day_number=day.day_number,
        sub_topic=day.sub_topic,
        description=day.description,
    )


@router.delete("/days/{day_id}")
async def delete_day(
    day_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> dict[str, bool]:
    service = SyllabusService()
    success = await service.delete_day(db, day_id)
    if not success:
        raise HTTPException(status_code=404, detail="day_not_found")
    return {"ok": True}
