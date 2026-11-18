"""Teaching readers that other domains' routes are given."""

from __future__ import annotations

from fastapi import Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.teaching.application.lesson_places import LessonPlaceReader
from app.domains.teaching.infrastructure.lesson_places import SqlAlchemyLessonPlaces


def lesson_place_reader(db: AsyncSession = Depends(get_db)) -> LessonPlaceReader:
    return SqlAlchemyLessonPlaces(db)
