"""Curriculum query routes + scheme-of-work / lesson-period management."""
from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.curriculum.models.curriculum import (
    ClassSession,
    CurriculumSubtopic,
    CurriculumTopic,
)
from app.domains.curriculum.schemas import (
    LessonPeriodCreateRequest,
    LessonPeriodResponse,
    LessonPeriodUpdateRequest,
    SchemeOfWorkResponse,
    SchemeOfWorkUpdateRequest,
    TermClassSubjectResponse,
)
from app.domains.curriculum.services.syllabus_service import SyllabusService

router = APIRouter(prefix="/curriculum", tags=["curriculum"])


@router.get("/topics")
async def list_topics(
    subject: str | None = None,
    track: str | None = None,
    grade: str | None = None,
    term: str | None = None,
    week: int | None = None,
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    stmt = select(CurriculumTopic)
    if subject:
        stmt = stmt.filter(CurriculumTopic.subject == subject)
    if track:
        stmt = stmt.filter(CurriculumTopic.track == track)
    if grade:
        stmt = stmt.filter(CurriculumTopic.grade == grade)
    if term:
        stmt = stmt.filter(CurriculumTopic.term == term)
    if week:
        stmt = stmt.filter(CurriculumTopic.week == week)

    stmt = stmt.order_by(CurriculumTopic.week.asc()).limit(limit)
    result = await db.execute(stmt)
    results = result.scalars().all()

    return [
        {
            "topic_key": item.topic_key,
            "subject": item.subject,
            "track": item.track,
            "grade": item.grade,
            "term": item.term,
            "week": item.week,
            "topic": item.topic,
            "general_objectives": item.general_objectives,
        }
        for item in results
    ]


@router.get("/sessions")
async def list_sessions(
    subject: str | None = None,
    track: str | None = None,
    grade: str | None = None,
    term: str | None = None,
    week: int | None = None,
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    stmt = (
        select(ClassSession, CurriculumSubtopic)
        .join(CurriculumSubtopic, ClassSession.subtopic_id == CurriculumSubtopic.subtopic_id)
    )
    if subject:
        stmt = stmt.filter(ClassSession.subject == subject)
    if track:
        stmt = stmt.filter(ClassSession.track == track)
    if grade:
        stmt = stmt.filter(ClassSession.grade == grade)
    if term:
        stmt = stmt.filter(ClassSession.term == term)
    if week:
        stmt = stmt.filter(ClassSession.week == week)

    stmt = stmt.order_by(ClassSession.week.asc(), ClassSession.day_index.asc()).limit(limit)
    result = await db.execute(stmt)
    results = result.all()

    return [
        {
            "session_id": session_item.session_id,
            "subject": session_item.subject,
            "track": session_item.track,
            "grade": session_item.grade,
            "term": session_item.term,
            "week": session_item.week,
            "day_index": session_item.day_index,
            "topic_key": session_item.topic_key,
            "subtopic_id": session_item.subtopic_id,
            "subtopic_title": subtopic.title,
            "session_objectives": session_item.session_objectives,
        }
        for session_item, subtopic in results
    ]


# ── Scheme of Work / Lesson Period routes ──


def _lp_to_response(lp: object) -> LessonPeriodResponse:
    """Convert a LessonPeriod ORM object to a response schema."""
    return LessonPeriodResponse(
        id=lp.id,
        scheme_of_work_id=lp.scheme_of_work_id,
        period_number=lp.period_number,
        title=lp.title,
        subtopic_id=lp.subtopic_id,
        subtopic_title=(
            lp.subtopic.title if lp.subtopic else None
        ),
    )


def _tcs_to_response(tcs: object) -> TermClassSubjectResponse:
    """Convert a TermClassSubject ORM object to a response schema."""
    return TermClassSubjectResponse(
        id=tcs.id,
        course_id=tcs.course_id,
        term=tcs.term,
        year=tcs.year,
        created_at=tcs.created_at,
        weeks=[
            SchemeOfWorkResponse(
                id=w.id,
                term_class_subject_id=w.term_class_subject_id,
                week_number=w.week_number,
                title=w.title,
                objectives=w.objectives,
                lesson_periods=[
                    _lp_to_response(lp)
                    for lp in w.lesson_periods
                ],
            )
            for w in tcs.weeks
        ],
    )


@router.get("/term-class-subjects/by-id/{tcs_id}", response_model=TermClassSubjectResponse)
async def get_term_class_subject_by_id(
    tcs_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> TermClassSubjectResponse:
    service = SyllabusService()
    tcs = await service.get_term_class_subject(db, tcs_id)
    if not tcs:
        raise HTTPException(status_code=404, detail="term_class_subject_not_found")
    return _tcs_to_response(tcs)


@router.get("/term-class-subjects/{course_id}", response_model=TermClassSubjectResponse)
async def get_term_class_subject(
    course_id: uuid.UUID,
    term: str | None = None,
    db: AsyncSession = Depends(get_db),
) -> TermClassSubjectResponse:
    service = SyllabusService()
    tcs = await service.get_term_class_subject_for_course(db, course_id, term=term)
    if not tcs:
        raise HTTPException(status_code=404, detail="term_class_subject_not_found")
    return _tcs_to_response(tcs)


@router.get("/scheme-of-work/{week_id}", response_model=SchemeOfWorkResponse)
async def get_scheme_of_work_week(
    week_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> SchemeOfWorkResponse:
    from sqlalchemy.orm import joinedload

    from app.domains.curriculum.models.syllabus import SchemeOfWork

    result = await db.execute(
        select(SchemeOfWork)
        .where(SchemeOfWork.id == week_id)
        .options(joinedload(SchemeOfWork.lesson_periods))
    )
    week = result.scalars().unique().first()
    if not week:
        raise HTTPException(status_code=404, detail="week_not_found")

    return SchemeOfWorkResponse(
        id=week.id,
        term_class_subject_id=week.term_class_subject_id,
        week_number=week.week_number,
        title=week.title,
        objectives=week.objectives,
        lesson_periods=[_lp_to_response(lp) for lp in week.lesson_periods],
    )


@router.put("/scheme-of-work/{week_id}", response_model=SchemeOfWorkResponse)
async def update_scheme_of_work_week(
    week_id: uuid.UUID,
    payload: SchemeOfWorkUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> SchemeOfWorkResponse:
    service = SyllabusService()
    week = await service.update_week(db, week_id, payload)
    if not week:
        raise HTTPException(status_code=404, detail="week_not_found")

    return SchemeOfWorkResponse(
        id=week.id,
        term_class_subject_id=week.term_class_subject_id,
        week_number=week.week_number,
        title=week.title,
        objectives=week.objectives,
        lesson_periods=[_lp_to_response(lp) for lp in week.lesson_periods],
    )


@router.post(
    "/scheme-of-work/{week_id}/lesson-periods",
    response_model=LessonPeriodResponse,
)
async def create_lesson_period(
    week_id: uuid.UUID,
    payload: LessonPeriodCreateRequest,
    db: AsyncSession = Depends(get_db),
) -> LessonPeriodResponse:
    service = SyllabusService()
    try:
        period = await service.add_lesson_period_to_week(db, week_id, payload)
    except Exception:
        raise HTTPException(status_code=404, detail="week_not_found_or_error")

    return _lp_to_response(period)


@router.put("/lesson-periods/{period_id}", response_model=LessonPeriodResponse)
async def update_lesson_period(
    period_id: uuid.UUID,
    payload: LessonPeriodUpdateRequest,
    db: AsyncSession = Depends(get_db),
) -> LessonPeriodResponse:
    service = SyllabusService()
    period = await service.update_lesson_period(db, period_id, payload)
    if not period:
        raise HTTPException(status_code=404, detail="lesson_period_not_found")

    return _lp_to_response(period)


@router.delete("/lesson-periods/{period_id}")
async def delete_lesson_period(
    period_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
) -> dict[str, bool]:
    service = SyllabusService()
    success = await service.delete_lesson_period(db, period_id)
    if not success:
        raise HTTPException(status_code=404, detail="lesson_period_not_found")
    return {"ok": True}
