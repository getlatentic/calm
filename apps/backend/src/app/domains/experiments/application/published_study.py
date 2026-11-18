"""The published study: its lessons, which anyone may read, and nothing else."""

from __future__ import annotations

import uuid
from collections.abc import Sequence
from dataclasses import dataclass
from typing import Protocol

from app.domains.teaching.application.lesson_places import LessonPlaceReader
from app.domains.teaching.domain import canonical_term_sort_key


@dataclass(frozen=True)
class PublishedExperiment:
    experiment_id: str
    lesson_period_id: uuid.UUID | None


@dataclass(frozen=True)
class PublishedLesson:
    """One lesson of the published study, as the study page lists it."""

    experiment_id: str
    lesson_title: str
    term: str | None
    week: int | None


class PublishedStudyReader(Protocol):
    async def experiment_is_published(self, experiment_id: str) -> bool: ...

    async def lessons_are_published(self, plan_version_ids: Sequence[str]) -> bool: ...

    async def experiments(self) -> list[PublishedExperiment]: ...


def _teaching_order(lesson: PublishedLesson) -> tuple[int, str, int]:
    return (*canonical_term_sort_key(lesson.term), lesson.week or 0)


async def list_published_lessons(
    study: PublishedStudyReader, lessons: LessonPlaceReader
) -> list[PublishedLesson]:
    """The study's lessons in teaching order, named as the teaching sequence names them."""
    experiments = await study.experiments()
    places = await lessons.places(
        [e.lesson_period_id for e in experiments if e.lesson_period_id is not None]
    )
    published = []
    for experiment in experiments:
        place = places.get(experiment.lesson_period_id) if experiment.lesson_period_id else None
        published.append(
            PublishedLesson(
                experiment_id=experiment.experiment_id,
                lesson_title=place.title if place else experiment.experiment_id,
                term=place.term if place else None,
                week=place.week if place else None,
            )
        )
    return sorted(published, key=_teaching_order)
