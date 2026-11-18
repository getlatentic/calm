"""The published study, open to anyone."""

from __future__ import annotations

from dataclasses import asdict

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.domains.experiments.api.published_study_access import published_study_reader
from app.domains.experiments.application.published_study import PublishedStudyReader

router = APIRouter(prefix="/study", tags=["study"])


class PublishedLessonResponse(BaseModel):
    experiment_id: str
    lesson_title: str
    term: str | None
    week: int | None


@router.get("/stories", response_model=list[PublishedLessonResponse])
async def list_study_stories(
    published: PublishedStudyReader = Depends(published_study_reader),
) -> list[PublishedLessonResponse]:
    """The study's lessons, in teaching order, each with a story anyone may read."""
    return [PublishedLessonResponse(**asdict(lesson)) for lesson in await published.lessons()]
