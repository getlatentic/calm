from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.domains.curriculum.models.curriculum import (
    ClassSession,
    CurriculumSubtopic,
    CurriculumTopic,
    ReferenceMaterial,
)
from app.domains.lesson_generator.services.generator import LessonPlanGenerationResult
from app.domains.plans.models.plans import LessonPlan, PlanVersion


@dataclass
class SessionContext:
    session_id: str
    subject: str
    track: str
    grade: str
    term: str
    week: int
    day_index: int
    topic: str
    subtopic: str
    duration_minutes: int
    session_objectives: list[str]
    general_objectives: list[str]
    reference_materials: list[dict[str, Any]]


@dataclass
class PlanVersionInfo:
    plan_id: str
    version_id: str
    status: str


async def build_session_context(db: AsyncSession, session_id: str) -> SessionContext | None:
    # 1. Try Legacy ClassSession (String ID)
    result = await db.execute(
        select(ClassSession).filter(ClassSession.session_id == session_id)
    )
    session_row = result.scalars().first()

    if session_row:
        topic_result = await db.execute(
            select(CurriculumTopic).filter(CurriculumTopic.topic_key == session_row.topic_key)
        )
        topic_row = topic_result.scalars().first()

        subtopic_result = await db.execute(
            select(CurriculumSubtopic).filter(
                CurriculumSubtopic.subtopic_id == session_row.subtopic_id
            )
        )
        subtopic_row = subtopic_result.scalars().first()

        if topic_row and subtopic_row:
            ref_result = await db.execute(
                select(ReferenceMaterial).filter(
                    ReferenceMaterial.subject == session_row.subject,
                    ReferenceMaterial.track == session_row.track,
                    ReferenceMaterial.grade == session_row.grade,
                )
            )
            reference_rows = ref_result.scalars().all()
            reference_materials = [
                {
                    "source_id": ref.source_id,
                    "type": ref.type,
                    "title": ref.title,
                    "topics": ref.topics,
                    "chunk_refs": ref.chunk_refs,
                }
                for ref in reference_rows
            ]

            return SessionContext(
                session_id=session_row.session_id,
                subject=session_row.subject,
                track=session_row.track,
                grade=session_row.grade,
                term=session_row.term,
                week=session_row.week,
                day_index=session_row.day_index,
                topic=topic_row.topic,
                subtopic=subtopic_row.title,
                duration_minutes=session_row.duration_minutes,
                session_objectives=list(session_row.session_objectives or []),
                general_objectives=list(topic_row.general_objectives or []),
                reference_materials=reference_materials,
            )

    # 2. Try SyllabusDay (UUID)
    try:
        uuid_obj = uuid.UUID(session_id)
    except ValueError:
        return None

    from app.domains.personalization.models.syllabus import SyllabusDay, SyllabusWeek, SchemeOfWork
    from app.domains.personalization.models.structure import Course
    from app.domains.personalization.models.core import Subject, GradeLevel

    day_result = await db.execute(
        select(SyllabusDay)
        .options(
            selectinload(SyllabusDay.week)
            .selectinload(SyllabusWeek.scheme)
            .selectinload(SchemeOfWork.course)
            .selectinload(Course.subject),
            selectinload(SyllabusDay.week)
            .selectinload(SyllabusWeek.scheme)
            .selectinload(SchemeOfWork.course)
            .selectinload(Course.grade_level),
        )
        .filter(SyllabusDay.id == uuid_obj)
    )
    day_row = day_result.scalars().first()

    if not day_row:
        return None

    week_row = day_row.week
    scheme_row = week_row.scheme
    course_row = scheme_row.course
    subject_row = course_row.subject
    grade_row = course_row.grade_level

    ref_result = await db.execute(
        select(ReferenceMaterial).filter(
            ReferenceMaterial.subject == subject_row.name,
            ReferenceMaterial.grade == grade_row.name,
        )
    )
    reference_rows = ref_result.scalars().all()
    reference_materials = [
        {
            "source_id": ref.source_id,
            "type": ref.type,
            "title": ref.title,
            "topics": ref.topics,
            "chunk_refs": ref.chunk_refs,
        }
        for ref in reference_rows
    ]

    objectives = []
    if week_row.objectives and isinstance(week_row.objectives, dict):
        objectives = week_row.objectives.get("goals", [])

    return SessionContext(
        session_id=str(day_row.id),
        subject=subject_row.name,
        track="General",
        grade=grade_row.name,
        term=scheme_row.term,
        week=week_row.week_number,
        day_index=day_row.day_number,
        topic=week_row.topic,
        subtopic=day_row.sub_topic,
        duration_minutes=45,
        session_objectives=objectives,
        general_objectives=objectives,
        reference_materials=reference_materials,
    )


async def persist_plan_version(
    db: AsyncSession,
    session_context: SessionContext,
    generation: LessonPlanGenerationResult,
    created_by: str | None = None,
) -> PlanVersionInfo:
    if created_by:
        scoped_uuid = uuid.uuid5(
            uuid.NAMESPACE_DNS, f"{session_context.session_id}-{created_by}"
        )
        plan_id = f"LP-{scoped_uuid}"
    else:
        plan_id = f"LP-{session_context.session_id}"

    result = await db.execute(select(LessonPlan).filter(LessonPlan.plan_id == plan_id))
    existing_plan = result.scalars().first()

    if existing_plan is None:
        plan = LessonPlan(
            plan_id=plan_id,
            session_id=session_context.session_id,
            title=(
                f"{session_context.grade} {session_context.subject} "
                f"Week {session_context.week} Session {session_context.day_index}: "
                f"{session_context.subtopic}"
            ),
            subject=session_context.subject,
            track=session_context.track,
            grade=session_context.grade,
            created_by=created_by,
        )
        db.add(plan)
    else:
        plan = existing_plan

    version_id = (
        f"{plan_id}-V{datetime.now(timezone.utc).strftime('%Y%m%d%H%M%S')}-"
        f"{uuid.uuid4().hex[:6]}"
    )
    plan_version = PlanVersion(
        version_id=version_id,
        plan_id=plan.plan_id,
        source_type="generated",
        parent_version_id=None,
        lesson_plan_text_ref=f"db://plan_versions/{version_id}/lesson_plan",
        plan_ir_ref=f"db://plan_versions/{version_id}/plan_ir",
        lesson_plan_text=generation.lesson_plan_markdown,
        plan_ir_json=generation.plan_ir,
        run_metadata=generation.run_metadata,
    )
    db.add(plan_version)
    await db.commit()

    return PlanVersionInfo(
        plan_id=plan.plan_id, version_id=version_id, status=plan_version.status
    )
