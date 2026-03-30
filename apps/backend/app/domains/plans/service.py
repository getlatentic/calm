from __future__ import annotations

import uuid
from dataclasses import dataclass, field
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
from app.domains.curriculum.models.textbook import TextbookRecord, TextbookRecordSubtopic
from app.domains.curriculum.models.themes import CurriculumTheme
from app.domains.lesson_generator.services.generator import LessonPlanGenerationResult
from app.domains.plans.models.plans import LessonPlan, PlanVersion
from app.domains.plans.textbook_retrieval import build_query_text, rank_bm25, truncate_text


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
    # NERDC enrichment fields
    theme: str = ""
    performance_objectives: list[str] = field(default_factory=list)
    teacher_activities: list[str] = field(default_factory=list)
    student_activities: list[str] = field(default_factory=list)
    instructional_materials: list[str] = field(default_factory=list)
    evaluation_guide: list[str] = field(default_factory=list)
    textbook_references: list[dict[str, Any]] = field(default_factory=list)
    entry_behaviour: list[str] = field(default_factory=list)
    average_age: int | None = None


@dataclass
class PlanVersionInfo:
    plan_id: str
    version_id: str
    status: str


def _summarize_textbook_title(record: TextbookRecord) -> str:
    heading = ""
    if isinstance(record.heading_path, list) and record.heading_path:
        heading = " > ".join(str(part) for part in record.heading_path if part)
    elif isinstance(record.heading_path, dict):
        heading = str(record.heading_path.get("label") or record.heading_path.get("title") or "")

    title_parts = [part for part in [record.chapter_title, heading] if part]
    if title_parts:
        return " - ".join(title_parts)
    if record.chapter_title:
        return record.chapter_title
    if heading:
        return heading
    return record.record_type.replace("_", " ").title()


async def _load_textbook_references(
    db: AsyncSession,
    subtopic_id: str,
    *,
    query_text: str | None = None,
    max_records: int = 24,
    max_chars: int = 2000,
) -> list[dict[str, Any]]:
    """Load record-level textbook evidence mapped to a subtopic and rank with BM25."""
    result = await db.execute(
        select(TextbookRecord, TextbookRecordSubtopic)
        .join(
            TextbookRecordSubtopic,
            TextbookRecord.record_id == TextbookRecordSubtopic.record_id,
        )
        .filter(TextbookRecordSubtopic.subtopic_id == subtopic_id)
    )

    refs: list[dict[str, Any]] = []
    for record, record_link in result.all():
        refs.append(
            {
                "title": _summarize_textbook_title(record),
                "section_ref": record.record_id,
                "content": truncate_text(
                    record.retrieval_text or record.content_text or record.prompt_text or "",
                    max_chars=max_chars,
                ),
                "retrieval_text": (record.retrieval_text or record.content_text or record.prompt_text or "").strip(),
                "record_type": record.record_type,
                "primary_subtopic_id": record.primary_subtopic_id,
                "matched_subtopic_id": record_link.subtopic_id,
                "source_html_path": record.source_html_path,
                "source_anchor_id": record.source_anchor_id,
                "asset_refs": record.asset_refs,
                "is_primary": bool(record_link.is_primary),
            }
        )

    ranked = rank_bm25(
        query_text or "",
        refs,
        text_getter=lambda ref: " ".join(
            str(ref.get(key) or "")
            for key in ["title", "retrieval_text", "record_type", "matched_subtopic_id"]
        ),
        score_boost=lambda ref: 0.2 if ref.get("is_primary") else 0.0,
    )
    ordered = [ref for _, ref in ranked]
    if not query_text:
        ordered.sort(
            key=lambda ref: (
                not bool(ref.get("is_primary")),
                str(ref.get("record_type") or ""),
                str(ref.get("section_ref") or ""),
            )
        )
    return ordered[:max_records]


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

            # Load theme
            theme_title = ""
            if topic_row.theme_id:
                theme_result = await db.execute(
                    select(CurriculumTheme).filter(CurriculumTheme.id == topic_row.theme_id)
                )
                theme_row = theme_result.scalars().first()
                if theme_row:
                    theme_title = theme_row.title

            # Load textbook references
            textbook_refs = await _load_textbook_references(
                db,
                subtopic_row.subtopic_id,
                query_text=build_query_text(
                    topic_row.topic,
                    subtopic_row.title,
                    subtopic_row.performance_objectives or [],
                    session_row.session_objectives or [],
                ),
            )

            # Derive entry behaviour from previous session
            entry_behaviour: list[str] = []
            prev_result = await db.execute(
                select(ClassSession).filter(
                    ClassSession.topic_key == session_row.topic_key,
                    ClassSession.sequence_in_topic == session_row.sequence_in_topic - 1,
                )
            )
            prev_session = prev_result.scalars().first()
            if prev_session:
                prev_sub_result = await db.execute(
                    select(CurriculumSubtopic).filter(
                        CurriculumSubtopic.subtopic_id == prev_session.subtopic_id
                    )
                )
                prev_sub = prev_sub_result.scalars().first()
                if prev_sub and prev_sub.performance_objectives:
                    entry_behaviour = list(prev_sub.performance_objectives)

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
                theme=theme_title,
                performance_objectives=list(subtopic_row.performance_objectives or []),
                teacher_activities=list(subtopic_row.teacher_activities or []),
                student_activities=list(subtopic_row.student_activities or []),
                instructional_materials=list(subtopic_row.teaching_learning_materials or []),
                evaluation_guide=list(subtopic_row.evaluation_guide or []),
                textbook_references=textbook_refs,
                entry_behaviour=entry_behaviour,
            )

    # 2. Try LessonPeriod (UUID)
    try:
        uuid_obj = uuid.UUID(session_id)
    except ValueError:
        return None

    from app.domains.curriculum.models.syllabus import (
        LessonPeriod,
        SchemeOfWork,
        TermClassSubject,
    )
    from app.domains.school.models.structure import Course

    day_result = await db.execute(
        select(LessonPeriod)
        .options(
            selectinload(LessonPeriod.scheme_of_work)
            .selectinload(SchemeOfWork.term_class_subject)
            .selectinload(TermClassSubject.course)
            .selectinload(Course.subject),
            selectinload(LessonPeriod.scheme_of_work)
            .selectinload(SchemeOfWork.term_class_subject)
            .selectinload(TermClassSubject.course)
            .selectinload(Course.grade_level),
        )
        .filter(LessonPeriod.id == uuid_obj)
    )
    day_row = day_result.scalars().first()

    if not day_row:
        return None

    week_row = day_row.scheme_of_work
    scheme_row = week_row.term_class_subject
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

    # Extract NERDC fields from subtopic
    subtopic_obj = day_row.subtopic
    performance_objectives: list[str] = []
    teacher_activities: list[str] = []
    student_activities: list[str] = []
    instructional_materials: list[str] = []
    evaluation_guide: list[str] = []
    textbook_refs: list[dict[str, Any]] = []
    entry_behaviour: list[str] = []
    theme_title = ""

    if subtopic_obj:
        performance_objectives = list(subtopic_obj.performance_objectives or [])
        teacher_activities = list(subtopic_obj.teacher_activities or [])
        student_activities = list(subtopic_obj.student_activities or [])
        instructional_materials = list(subtopic_obj.teaching_learning_materials or [])
        evaluation_guide = list(subtopic_obj.evaluation_guide or [])

        # Load theme via topic
        topic_result = await db.execute(
            select(CurriculumTopic).filter(
                CurriculumTopic.topic_key == subtopic_obj.topic_key
            )
        )
        topic_row = topic_result.scalars().first()
        if topic_row and topic_row.theme_id:
            theme_result = await db.execute(
                select(CurriculumTheme).filter(CurriculumTheme.id == topic_row.theme_id)
            )
            theme_row = theme_result.scalars().first()
            if theme_row:
                theme_title = theme_row.title

        # Load textbook references
        textbook_refs = await _load_textbook_references(
            db,
            subtopic_obj.subtopic_id,
            query_text=build_query_text(
                week_row.title,
                subtopic_obj.title,
                subtopic_obj.performance_objectives or [],
                objectives,
            ),
        )

        # Derive entry behaviour from previous period
        if day_row.period_number > 1:
            prev_period_result = await db.execute(
                select(LessonPeriod)
                .filter(
                    LessonPeriod.scheme_of_work_id == day_row.scheme_of_work_id,
                    LessonPeriod.period_number == day_row.period_number - 1,
                )
            )
            prev_period = prev_period_result.scalars().first()
            if prev_period and prev_period.subtopic:
                entry_behaviour = list(prev_period.subtopic.performance_objectives or [])

    return SessionContext(
        session_id=str(day_row.id),
        subject=subject_row.name,
        track="General",
        grade=grade_row.name,
        term=scheme_row.term,
        week=week_row.week_number,
        day_index=day_row.period_number,
        topic=week_row.title,
        subtopic=(
            day_row.subtopic.title
            if day_row.subtopic else day_row.subtopic_id or ""
        ),
        duration_minutes=45,
        session_objectives=performance_objectives,
        general_objectives=objectives,
        reference_materials=reference_materials,
        theme=theme_title,
        performance_objectives=performance_objectives,
        teacher_activities=teacher_activities,
        student_activities=student_activities,
        instructional_materials=instructional_materials,
        evaluation_guide=evaluation_guide,
        textbook_references=textbook_refs,
        entry_behaviour=entry_behaviour,
        average_age=grade_row.average_age,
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
        session_plan=generation.session_plan,
        run_metadata=generation.run_metadata,
    )
    db.add(plan_version)
    await db.commit()

    return PlanVersionInfo(
        plan_id=plan.plan_id, version_id=version_id, status=plan_version.status
    )
