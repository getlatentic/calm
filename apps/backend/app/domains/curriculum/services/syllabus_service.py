"""Service for managing Scheme of Work and Lesson Periods."""
import logging
import uuid
from typing import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.domains.curriculum.models.syllabus import LessonPeriod, SchemeOfWork, TermClassSubject
from app.domains.curriculum.schemas import (
    LessonPeriodCreateRequest,
    LessonPeriodUpdateRequest,
    SchemeOfWorkUpdateRequest,
)

logger = logging.getLogger(__name__)


class SyllabusService:
    """Service for scheme of work / lesson period management."""

    async def get_term_class_subject(
        self, db: AsyncSession, tcs_id: uuid.UUID
    ) -> TermClassSubject | None:
        """Get a term-class-subject by its ID."""
        stmt = (
            select(TermClassSubject)
            .where(TermClassSubject.id == tcs_id)
            .options(
                joinedload(TermClassSubject.weeks)
                .joinedload(SchemeOfWork.lesson_periods)
                .joinedload(LessonPeriod.subtopic)
            )
        )
        result = await db.execute(stmt)
        return result.scalars().unique().first()

    async def get_term_class_subject_for_course(
        self, db: AsyncSession, course_id: uuid.UUID, term: str | None = None
    ) -> TermClassSubject | None:
        """Get the term-class-subject for a course, optionally filtered by term."""
        query = (
            select(TermClassSubject)
            .where(TermClassSubject.course_id == course_id)
            .options(
                joinedload(TermClassSubject.weeks)
                .joinedload(SchemeOfWork.lesson_periods)
                .joinedload(LessonPeriod.subtopic)
            )
        )

        if term:
            query = query.where(TermClassSubject.term == term)

        stmt = query.order_by(TermClassSubject.created_at.desc()).limit(1)
        result = await db.execute(stmt)
        return result.scalars().unique().first()

    async def get_weeks_for_term_class_subject(
        self, db: AsyncSession, term_class_subject_id: uuid.UUID
    ) -> Sequence[SchemeOfWork]:
        """List all weeks for a term-class-subject."""
        stmt = (
            select(SchemeOfWork)
            .where(SchemeOfWork.term_class_subject_id == term_class_subject_id)
            .options(joinedload(SchemeOfWork.lesson_periods))
            .order_by(SchemeOfWork.week_number)
        )
        result = await db.execute(stmt)
        return result.scalars().unique().all()

    async def get_lesson_periods_for_week(
        self, db: AsyncSession, scheme_of_work_id: uuid.UUID
    ) -> Sequence[LessonPeriod]:
        """List all lesson periods for a scheme-of-work week."""
        stmt = (
            select(LessonPeriod)
            .where(LessonPeriod.scheme_of_work_id == scheme_of_work_id)
            .order_by(LessonPeriod.period_number)
        )
        result = await db.execute(stmt)
        return result.scalars().all()

    async def update_week(
        self, db: AsyncSession, week_id: uuid.UUID, data: SchemeOfWorkUpdateRequest
    ) -> SchemeOfWork | None:
        """Update a scheme-of-work week."""
        result = await db.execute(
            select(SchemeOfWork)
            .where(SchemeOfWork.id == week_id)
            .options(joinedload(SchemeOfWork.lesson_periods))
        )
        week = result.scalars().unique().first()
        if not week:
            return None

        if data.title is not None:
            week.title = data.title
        if data.objectives is not None:
            week.objectives = data.objectives

        db.add(week)
        await db.commit()
        await db.refresh(week)
        return week

    async def add_lesson_period_to_week(
        self, db: AsyncSession, scheme_of_work_id: uuid.UUID, data: LessonPeriodCreateRequest
    ) -> LessonPeriod:
        """Add a lesson period to a scheme-of-work week."""
        period = LessonPeriod(
            scheme_of_work_id=scheme_of_work_id,
            period_number=data.period_number,
            subtopic_id=data.subtopic_id,
        )
        db.add(period)
        await db.commit()
        await db.refresh(period)
        return period

    async def update_lesson_period(
        self, db: AsyncSession, period_id: uuid.UUID, data: LessonPeriodUpdateRequest
    ) -> LessonPeriod | None:
        """Update a lesson period."""
        result = await db.execute(select(LessonPeriod).where(LessonPeriod.id == period_id))
        period = result.scalars().first()
        if not period:
            return None

        if data.subtopic_id is not None:
            period.subtopic_id = data.subtopic_id
        if data.period_number is not None:
            period.period_number = data.period_number

        db.add(period)
        await db.commit()
        await db.refresh(period)
        return period

    async def delete_lesson_period(self, db: AsyncSession, period_id: uuid.UUID) -> bool:
        """Delete a lesson period."""
        result = await db.execute(select(LessonPeriod).where(LessonPeriod.id == period_id))
        period = result.scalars().first()
        if not period:
            return False

        await db.delete(period)
        await db.commit()
        return True

    # ── Backward-compatible aliases ──
    get_scheme_for_course = get_term_class_subject_for_course
    get_weeks_for_scheme = get_weeks_for_term_class_subject
    get_days_for_week = get_lesson_periods_for_week
    add_day_to_week = add_lesson_period_to_week
    update_day = update_lesson_period
    delete_day = delete_lesson_period
