"""The published study, open to anyone."""

from __future__ import annotations

from dataclasses import asdict

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.domains.experiments.api.published_study_access import published_study_reader
from app.domains.experiments.application.published_study import (
    PublishedStudyReader,
    list_published_lessons,
)
from app.domains.teaching.api.deps import lesson_place_reader
from app.domains.teaching.application.lesson_places import LessonPlaceReader

router = APIRouter(prefix="/study", tags=["study"])


class PublishedLessonResponse(BaseModel):
    experiment_id: str
    lesson_title: str
    term: str | None
    week: int | None


@router.get("/stories", response_model=list[PublishedLessonResponse])
async def list_study_stories(
    published: PublishedStudyReader = Depends(published_study_reader),
    lessons: LessonPlaceReader = Depends(lesson_place_reader),
) -> list[PublishedLessonResponse]:
    """The study's lessons, in teaching order, each with a story anyone may read."""
    return [
        PublishedLessonResponse(**asdict(lesson))
        for lesson in await list_published_lessons(published, lessons)
    ]
