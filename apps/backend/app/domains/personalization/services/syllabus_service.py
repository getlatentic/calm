"""Service for managing Syllabus and Schemes of Work."""
import uuid
from typing import Sequence
import logging

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import joinedload

from app.domains.personalization.models.syllabus import SchemeOfWork, SyllabusWeek, SyllabusDay
from app.domains.personalization.schemas import (
    SyllabusWeekUpdateRequest,
    SyllabusDayCreateRequest,
    SyllabusDayUpdateRequest,
)

logger = logging.getLogger(__name__)


class SyllabusService:
    """Service for syllabus management."""

    async def get_scheme_for_course(
        self, db: AsyncSession, course_id: uuid.UUID, term: str | None = None
    ) -> SchemeOfWork | None:
        """Get the current scheme of work for a course, optionally filtered by term."""
        query = (
            select(SchemeOfWork)
            .where(SchemeOfWork.course_id == course_id)
            .options(
                joinedload(SchemeOfWork.weeks).joinedload(SyllabusWeek.days)
            )
        )

        if term:
            query = query.where(SchemeOfWork.term == term)

        stmt = query.order_by(SchemeOfWork.created_at.desc()).limit(1)
        result = await db.execute(stmt)
        return result.scalars().unique().first()

    async def get_weeks_for_scheme(
        self, db: AsyncSession, scheme_id: uuid.UUID
    ) -> Sequence[SyllabusWeek]:
        """List all weeks for a scheme."""
        stmt = (
            select(SyllabusWeek)
            .where(SyllabusWeek.scheme_id == scheme_id)
            .options(joinedload(SyllabusWeek.days))
            .order_by(SyllabusWeek.week_number)
        )
        result = await db.execute(stmt)
        return result.scalars().unique().all()

    async def get_days_for_week(
        self, db: AsyncSession, week_id: uuid.UUID
    ) -> Sequence[SyllabusDay]:
        """List all days for a week."""
        stmt = (
            select(SyllabusDay)
            .where(SyllabusDay.week_id == week_id)
            .order_by(SyllabusDay.day_number)
        )
        result = await db.execute(stmt)
        return result.scalars().all()

    async def update_week(
        self, db: AsyncSession, week_id: uuid.UUID, data: SyllabusWeekUpdateRequest
    ) -> SyllabusWeek | None:
        """Update a syllabus week."""
        result = await db.execute(
            select(SyllabusWeek)
            .where(SyllabusWeek.id == week_id)
            .options(joinedload(SyllabusWeek.days))
        )
        week = result.scalars().unique().first()
        if not week:
            return None

        if data.topic is not None:
            week.topic = data.topic
        if data.objectives is not None:
            week.objectives = data.objectives

        db.add(week)
        await db.commit()
        await db.refresh(week)
        return week

    async def add_day_to_week(
        self, db: AsyncSession, week_id: uuid.UUID, data: SyllabusDayCreateRequest
    ) -> SyllabusDay:
        """Add a day (session) to a week."""
        day = SyllabusDay(
            week_id=week_id,
            day_number=data.day_number,
            sub_topic=data.sub_topic,
            description=data.description,
        )
        db.add(day)
        await db.commit()
        await db.refresh(day)
        return day

    async def update_day(
        self, db: AsyncSession, day_id: uuid.UUID, data: SyllabusDayUpdateRequest
    ) -> SyllabusDay | None:
        """Update a syllabus day."""
        result = await db.execute(select(SyllabusDay).where(SyllabusDay.id == day_id))
        day = result.scalars().first()
        if not day:
            return None

        if data.sub_topic is not None:
            day.sub_topic = data.sub_topic
        if data.description is not None:
            day.description = data.description
        if data.day_number is not None:
            day.day_number = data.day_number

        db.add(day)
        await db.commit()
        await db.refresh(day)
        return day

    async def delete_day(self, db: AsyncSession, day_id: uuid.UUID) -> bool:
        """Delete a syllabus day."""
        result = await db.execute(select(SyllabusDay).where(SyllabusDay.id == day_id))
        day = result.scalars().first()
        if not day:
            return False

        await db.delete(day)
        await db.commit()
        return True
