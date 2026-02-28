from __future__ import annotations

import logging
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import cast, select, String, or_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.compiler.models.compiler import TutoringPack
from app.domains.lesson_generator.agents.schema_validator import SchemaValidatorAgent
from app.domains.lesson_generator.deps import (
    get_lesson_plan_generator,
    get_schema_validator,
)
from app.domains.lesson_generator.normalizers import normalize_plan_ir
from app.domains.lesson_generator.services.generator import LessonPlanGenerator
from app.domains.personalization.models.syllabus import SyllabusDay, SyllabusWeek, SchemeOfWork
from app.domains.plans.models.plans import LessonPlan, PlanVersion
from app.domains.plans.schemas import (
    PlanApproveRequest,
    PlanApproveResponse,
    PlanGenerateRequest,
    PlanGenerateResponse,
    PlanVersionSummary,
)
from app.domains.plans.service import build_session_context, persist_plan_version

router = APIRouter(prefix="/plans", tags=["plans"])
logger = logging.getLogger(__name__)


@router.post("/approve", response_model=PlanApproveResponse)
async def approve_plan_version(
    payload: PlanApproveRequest,
    db: AsyncSession = Depends(get_db),
) -> PlanApproveResponse:
    """Approve a plan version, making it ready for compilation."""
    result = await db.execute(
        select(PlanVersion).filter(PlanVersion.version_id == payload.version_id)
    )
    plan_version = result.scalars().first()
    if plan_version is None:
        raise HTTPException(status_code=404, detail="plan_version_not_found")

    plan_version.status = "approved"
    plan_version.approved_at = datetime.now(timezone.utc)
    plan_version.approved_by = payload.approved_by
    await db.commit()
    await db.refresh(plan_version)

    return PlanApproveResponse(
        plan_id=plan_version.plan_id,
        version_id=plan_version.version_id,
        status=plan_version.status,
        approved_at=plan_version.approved_at,
        approved_by=plan_version.approved_by,
    )


@router.post("/generate", response_model=PlanGenerateResponse)
async def generate_plan(
    payload: PlanGenerateRequest,
    db: AsyncSession = Depends(get_db),
    generator: LessonPlanGenerator = Depends(get_lesson_plan_generator),
    schema_validator: SchemaValidatorAgent = Depends(get_schema_validator),
) -> PlanGenerateResponse:
    session_context = await build_session_context(db, payload.session_id)
    if session_context is None:
        raise HTTPException(status_code=404, detail="session not found")

    constraints = {
        "time_budget_minutes": payload.time_budget_minutes,
        "pedagogy_preferences": payload.pedagogy_preferences,
        "language_level": payload.language_level,
    }

    try:
        generation = await generator.generate(
            session_context={
                "session_id": session_context.session_id,
                "subject": session_context.subject,
                "track": session_context.track,
                "grade": session_context.grade,
                "term": session_context.term,
                "week": session_context.week,
                "day_index": session_context.day_index,
                "topic": session_context.topic,
                "subtopic": session_context.subtopic,
                "duration_minutes": session_context.duration_minutes,
                "session_objectives": session_context.session_objectives,
            },
            curriculum_context={
                "topic": session_context.topic,
                "general_objectives": session_context.general_objectives,
                "session_objectives": session_context.session_objectives,
            },
            reference_context=session_context.reference_materials,
            constraints=constraints,
        )
    except ValueError as exc:
        logger.exception(
            "Plan generation validation error",
            extra={"session_id": session_context.session_id},
        )
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        logger.exception(
            "Plan generation failed",
            extra={"session_id": session_context.session_id},
        )
        raise HTTPException(status_code=502, detail="generation_failed") from exc

    generation.plan_ir = normalize_plan_ir(generation.plan_ir, session_context)
    validation = schema_validator.validate(
        generation.plan_ir,
        {
            "session_id": session_context.session_id,
            "subject": session_context.subject,
            "track": session_context.track,
            "grade": session_context.grade,
            "term": session_context.term,
            "week": session_context.week,
            "topic": session_context.topic,
            "subtopic": session_context.subtopic,
        },
    )
    if validation.schema_errors:
        raise HTTPException(status_code=422, detail={"errors": validation.schema_errors})
    if validation.context_errors:
        raise HTTPException(status_code=422, detail={"context_errors": validation.context_errors})

    plan_version = await persist_plan_version(
        db, session_context, generation, created_by=payload.teacher_id
    )

    return PlanGenerateResponse(
        plan_id=plan_version.plan_id,
        version_id=plan_version.version_id,
        lesson_plan_markdown=generation.lesson_plan_markdown,
        plan_ir=generation.plan_ir,
        session_id=session_context.session_id,
        version_status=plan_version.status,
    )


@router.get("/versions", response_model=list[PlanVersionSummary])
async def list_plan_versions(
    subject: str | None = None,
    track: str | None = None,
    grade: str | None = None,
    term: str | None = None,
    week: int | None = None,
    session_id: str | None = None,
    teacher_id: str | None = None,
    latest_only: bool = False,
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
) -> list[PlanVersionSummary]:
    stmt = (
        select(PlanVersion, LessonPlan, SyllabusDay, SyllabusWeek, SchemeOfWork)
        .join(LessonPlan, PlanVersion.plan_id == LessonPlan.plan_id)
        .outerjoin(SyllabusDay, LessonPlan.session_id == cast(SyllabusDay.id, String))
        .outerjoin(SyllabusWeek, SyllabusDay.week_id == SyllabusWeek.id)
        .outerjoin(SchemeOfWork, SyllabusWeek.scheme_id == SchemeOfWork.id)
    )

    if subject:
        stmt = stmt.filter(LessonPlan.subject == subject)
    if track:
        stmt = stmt.filter(LessonPlan.track == track)
    if grade:
        stmt = stmt.filter(LessonPlan.grade == grade)
    if term:
        stmt = stmt.filter(SchemeOfWork.term == term)
    if week:
        stmt = stmt.filter(SyllabusWeek.week_number == week)
    if session_id:
        stmt = stmt.filter(LessonPlan.session_id == session_id)
    if teacher_id:
        stmt = stmt.filter(LessonPlan.created_by == teacher_id)

    if latest_only:
        stmt = stmt.distinct(LessonPlan.plan_id)
        stmt = stmt.order_by(LessonPlan.plan_id, PlanVersion.created_at.desc())
    else:
        stmt = stmt.order_by(PlanVersion.created_at.desc())

    stmt = stmt.limit(limit)
    result = await db.execute(stmt)
    results = result.all()

    version_ids = [row[0].version_id for row in results]
    pack_map: dict[str, str] = {}
    if version_ids:
        packs_result = await db.execute(
            select(TutoringPack)
            .filter(TutoringPack.plan_version_id.in_(version_ids))
            .order_by(TutoringPack.created_at.desc())
        )
        packs = packs_result.scalars().all()
        for pack in packs:
            if pack.plan_version_id not in pack_map:
                pack_map[pack.plan_version_id] = pack.pack_id

    summaries: list[PlanVersionSummary] = []
    for row in results:
        plan_version = row[0]
        plan = row[1]
        day_new = row[2]
        week_new = row[3]
        scheme_new = row[4]

        plan_ir = plan_version.plan_ir_json or {}

        term_val = scheme_new.term if scheme_new else plan_ir.get("term", "Term 1")
        week_val = week_new.week_number if week_new else plan_ir.get("week", 1)
        topic_val = week_new.topic if week_new else plan_ir.get("topic", "Legacy Topic")
        subtopic_val = day_new.sub_topic if day_new else plan_ir.get("subtopic", "Legacy Unit")
        day_index_val = day_new.day_number if day_new else 1

        summaries.append(
            PlanVersionSummary(
                plan_id=plan.plan_id,
                version_id=plan_version.version_id,
                session_id=plan.session_id,
                subject=plan_ir.get("subject") or plan.subject,
                track=plan_ir.get("track") or plan.track,
                grade=plan_ir.get("grade") or plan.grade,
                term=term_val,
                week=week_val,
                day_index=day_index_val,
                topic=topic_val,
                subtopic=subtopic_val,
                status=plan_version.status,
                approved_at=plan_version.approved_at,
                approved_by=plan_version.approved_by,
                created_at=plan_version.created_at,
                pack_id=pack_map.get(plan_version.version_id),
            )
        )

    return summaries


@router.get("/{plan_id}", response_model=PlanGenerateResponse)
async def get_plan(
    plan_id: str,
    db: AsyncSession = Depends(get_db),
) -> PlanGenerateResponse:
    stmt = (
        select(PlanVersion, LessonPlan)
        .join(LessonPlan, PlanVersion.plan_id == LessonPlan.plan_id)
        .filter(or_(PlanVersion.version_id == plan_id, PlanVersion.plan_id == plan_id))
        .order_by(PlanVersion.created_at.desc())
    )
    result = await db.execute(stmt)
    row = result.first()
    if row is None:
        raise HTTPException(status_code=404, detail="plan not found")

    plan_version, plan = row

    pack_result = await db.execute(
        select(TutoringPack)
        .filter(TutoringPack.plan_version_id == plan_version.version_id)
        .order_by(TutoringPack.created_at.desc())
    )
    compiled_pack = pack_result.scalars().first()

    return PlanGenerateResponse(
        plan_id=plan_version.plan_id,
        version_id=plan_version.version_id,
        lesson_plan_markdown=plan_version.lesson_plan_text or "",
        plan_ir=plan_version.plan_ir_json or {},
        session_id=plan.session_id,
        version_status=plan_version.status,
        compiled_pack_id=compiled_pack.pack_id if compiled_pack else None,
    )
