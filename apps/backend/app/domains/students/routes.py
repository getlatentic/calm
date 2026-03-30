"""Student management routes."""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.personalization.subject_catalog import load_subject_catalog
from app.domains.personalization.validators import validate_student_subject_profile
from app.domains.school.models.core import GradeLevel
from app.domains.school.models.structure import Class
from app.domains.school.schemas import ClassResponse
from app.domains.students.models.student import StudentProfile
from app.domains.students.schemas import (
    PaginatedStudentResponse,
    StudentCreateRequest,
    StudentResponse,
    StudentUpdateRequest,
    SubjectCatalogResponse,
)

router = APIRouter(tags=["students"])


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
            grade=grade_name,
        )
        for cls, grade_name in rows
    ]


@router.post("/students", response_model=StudentResponse)
async def create_student(
    payload: StudentCreateRequest,
    db: AsyncSession = Depends(get_db),
) -> StudentResponse:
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

    count_stmt = select(func.count()).select_from(stmt.subquery())
    total = await db.scalar(count_stmt) or 0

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
            StudentProfile.code == student_id,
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
