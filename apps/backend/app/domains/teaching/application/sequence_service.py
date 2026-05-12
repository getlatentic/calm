from __future__ import annotations

import uuid
from dataclasses import dataclass

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.infrastructure.sequence_repository import TeachingSequenceRepository
from app.domains.teaching.models import LessonPeriod, SchemeOfWork
from app.domains.teaching.schemas import (
    LessonPeriodCreateRequest,
    LessonPeriodUpdateRequest,
    SchemeOfWorkUpdateRequest,
)


@dataclass(frozen=True)
class TeachingSequenceApplicationError(Exception):
    status_code: int
    detail: str


class TeachingSequenceApplicationService:
    def __init__(self, repository: TeachingSequenceRepository | None = None) -> None:
        self.repository = repository or TeachingSequenceRepository()

    async def get_term_class_subject_by_id(
        self,
        *,
        db: AsyncSession,
        term_class_subject_id: uuid.UUID,
    ) -> TermClassSubject:
        term_class_subject = await self.repository.get_term_class_subject(db, term_class_subject_id)
        if term_class_subject is None:
            raise TeachingSequenceApplicationError(404, "term_class_subject_not_found")
        return term_class_subject

    async def get_term_class_subject_for_course(
        self,
        *,
        db: AsyncSession,
        course_id: uuid.UUID,
        term: str | None,
    ) -> TermClassSubject:
        term_class_subject = await self.repository.get_latest_term_class_subject_for_course(
            db,
            course_id,
            term=term,
        )
        if term_class_subject is None:
            raise TeachingSequenceApplicationError(404, "term_class_subject_not_found")
        return term_class_subject

    async def get_scheme_of_work_week(
        self,
        *,
        db: AsyncSession,
        week_id: uuid.UUID,
    ) -> SchemeOfWork:
        week = await self.repository.get_scheme_of_work_week(db, week_id)
        if week is None:
            raise TeachingSequenceApplicationError(404, "week_not_found")
        return week

    async def update_scheme_of_work_week(
        self,
        *,
        db: AsyncSession,
        week_id: uuid.UUID,
        payload: SchemeOfWorkUpdateRequest,
    ) -> SchemeOfWork:
        week = await self.repository.get_scheme_of_work_week(db, week_id)
        if week is None:
            raise TeachingSequenceApplicationError(404, "week_not_found")

        if payload.title is not None:
            week.title = payload.title
        if payload.objectives is not None:
            week.objectives = payload.objectives
        return await self.repository.update_scheme_of_work_week(db, week)

    async def create_lesson_period(
        self,
        *,
        db: AsyncSession,
        week_id: uuid.UUID,
        payload: LessonPeriodCreateRequest,
    ) -> LessonPeriod:
        week = await self.repository.get_scheme_of_work_week(db, week_id)
        if week is None:
            raise TeachingSequenceApplicationError(404, "week_not_found")

        lesson_period = LessonPeriod(
            scheme_of_work_id=week.id,
            period_number=payload.period_number,
            subtopic_id=payload.subtopic_id,
        )
        return await self.repository.create_lesson_period(db, lesson_period)

    async def update_lesson_period(
        self,
        *,
        db: AsyncSession,
        lesson_period_id: uuid.UUID,
        payload: LessonPeriodUpdateRequest,
    ) -> LessonPeriod:
        lesson_period = await self.repository.get_lesson_period(db, lesson_period_id)
        if lesson_period is None:
            raise TeachingSequenceApplicationError(404, "lesson_period_not_found")

        if payload.subtopic_id is not None:
            lesson_period.subtopic_id = payload.subtopic_id
        if payload.period_number is not None:
            lesson_period.period_number = payload.period_number
        return await self.repository.update_lesson_period(db, lesson_period)

    async def delete_lesson_period(
        self,
        *,
        db: AsyncSession,
        lesson_period_id: uuid.UUID,
    ) -> None:
        lesson_period = await self.repository.get_lesson_period(db, lesson_period_id)
        if lesson_period is None:
            raise TeachingSequenceApplicationError(404, "lesson_period_not_found")
        await self.repository.delete_lesson_period(db, lesson_period)
