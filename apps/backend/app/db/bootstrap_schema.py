from __future__ import annotations

import uuid

from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession
from sqlalchemy.orm import selectinload

from app.db.metadata import target_metadata
from app.domains.school.models import Class, GradeLevel, School, TermClassSubject

DEFAULT_SCHOOL_CODE = "DEFAULT"
DEFAULT_SCHOOL_NAME = "Plan-to-Tutor Default School"


async def ensure_runtime_schema(
    *,
    engine: AsyncEngine,
    session: AsyncSession,
) -> None:
    await _create_missing_tables(engine)
    await _add_missing_columns(session)
    await _backfill_school_and_class_identity(session)


async def _create_missing_tables(engine: AsyncEngine) -> None:
    async with engine.begin() as connection:
        await connection.run_sync(target_metadata.create_all)


async def _add_missing_columns(session: AsyncSession) -> None:
    dialect_name = session.bind.dialect.name if session.bind is not None else ""
    if dialect_name != "postgresql":
        return

    statements = [
        "ALTER TABLE classes ADD COLUMN IF NOT EXISTS school_id UUID",
        (
            "CREATE INDEX IF NOT EXISTS ix_classes_school_id "
            "ON classes (school_id)"
        ),
        "ALTER TABLE term_class_subjects ADD COLUMN IF NOT EXISTS class_id UUID",
        (
            "CREATE INDEX IF NOT EXISTS ix_term_class_subjects_class_id "
            "ON term_class_subjects (class_id)"
        ),
        (
            "ALTER TABLE artefact_plans "
            "ADD COLUMN IF NOT EXISTS experiment_condition_run_id VARCHAR(64)"
        ),
        (
            "ALTER TABLE artefacts "
            "ADD COLUMN IF NOT EXISTS experiment_condition_run_id VARCHAR(64)"
        ),
        (
            "ALTER TABLE artefact_build_jobs "
            "ADD COLUMN IF NOT EXISTS experiment_condition_run_id VARCHAR(64)"
        ),
    ]
    for statement in statements:
        await session.execute(text(statement))
    await session.commit()


async def _backfill_school_and_class_identity(session: AsyncSession) -> None:
    school = (
        await session.execute(select(School).where(School.code == DEFAULT_SCHOOL_CODE))
    ).scalars().first()
    if school is None:
        school = School(
            id=uuid.uuid4(),
            code=DEFAULT_SCHOOL_CODE,
            name=DEFAULT_SCHOOL_NAME,
        )
        session.add(school)
        await session.flush()

    await session.execute(
        text(
            "UPDATE classes SET school_id = :school_id "
            "WHERE school_id IS NULL"
        ),
        {"school_id": school.id},
    )

    grade_name_by_id = {
        grade_level.id: grade_level.name
        for grade_level in (
            await session.execute(select(GradeLevel))
        ).scalars().all()
    }
    classes_by_grade: dict[uuid.UUID, Class] = {}
    for classroom in (
        await session.execute(
            select(Class).where(Class.school_id == school.id).order_by(Class.name.asc())
        )
    ).scalars().all():
        classes_by_grade.setdefault(classroom.grade_level_id, classroom)

    term_class_subjects = (
        await session.execute(
            select(TermClassSubject)
            .options(selectinload(TermClassSubject.course))
            .where(TermClassSubject.class_id.is_(None))
        )
    ).scalars().all()
    for subject_offering in term_class_subjects:
        course = subject_offering.course
        if course is None:
            continue
        classroom = classes_by_grade.get(course.grade_level_id)
        if classroom is None:
            grade_name = grade_name_by_id.get(course.grade_level_id, "CLASS")
            classroom = Class(
                id=uuid.uuid4(),
                name=grade_name,
                grade_level_id=course.grade_level_id,
                school_id=school.id,
            )
            session.add(classroom)
            await session.flush()
            classes_by_grade[course.grade_level_id] = classroom
        subject_offering.class_id = classroom.id

    await session.commit()
