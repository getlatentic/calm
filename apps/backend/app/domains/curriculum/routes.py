"""Curriculum query routes for verification."""
from fastapi import APIRouter, Depends, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.curriculum.models.curriculum import (
    ClassSession,
    CurriculumSubtopic,
    CurriculumTopic,
)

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
