"""Reads a lesson period's title, term and week."""

from __future__ import annotations

import uuid
from collections.abc import Sequence

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.application.lesson_places import LessonPlace
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork


class SqlAlchemyLessonPlaces:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def places(self, lesson_period_ids: Sequence[uuid.UUID]) -> dict[uuid.UUID, LessonPlace]:
        if not lesson_period_ids:
            return {}
        rows = await self._db.execute(
            select(
                LessonPeriod.id,
                LessonPeriod.title,
                TermClassSubject.term,
                SchemeOfWork.week_number,
            )
            .join(SchemeOfWork, SchemeOfWork.id == LessonPeriod.scheme_of_work_id)
            .join(TermClassSubject, TermClassSubject.id == SchemeOfWork.term_class_subject_id)
            .where(LessonPeriod.id.in_(set(lesson_period_ids)))
        )
        return {
            period_id: LessonPlace(title=title, term=term, week=week)
            for period_id, title, term, week in rows.all()
        }
