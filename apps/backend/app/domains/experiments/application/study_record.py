"""An ended experiment's record: where its notes came from, who rated them, and the ratings.

For an experiment imported from the published MSc study, the record reaches back to the
release it was imported from and to the rating documents its raters returned.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.application.study_results import LessonResults


@dataclass(frozen=True)
class DatasetRelease:
    """One published dataset, at the Hub commit the study was imported from."""

    repo: str
    revision: str
    provenance_sha256: str


@dataclass(frozen=True)
class StudySource:
    """The published release an imported study came from, and the importer that read it."""

    datasets: list[DatasetRelease]
    importer_sha256: str
    imported_at: datetime


@dataclass(frozen=True)
class GenerationRecord:
    """The model and prompt version that wrote some of a hypothesis's notes."""

    hypothesis: str
    model_name: str | None
    prompt_version: str | None
    notes: int


@dataclass(frozen=True)
class Provenance:
    #: Set for an experiment imported from the published study; none for one run in the app.
    source: StudySource | None
    generation: list[GenerationRecord]


@dataclass(frozen=True)
class RatedSet:
    """One rating document a study rater returned for a lesson: whom it rated, and how fully."""

    #: 1 scored one class note; 2 compared one learner's two notes.
    part: int
    rater: str
    rater_name: str
    packet: str
    #: Where the set sat in the rater's pile, from 1.
    delivery_order: int
    #: The note the set rated, or in Part 2 the note shown as A.
    note_id: str
    #: That note's condition, e.g. C2 or P1, and the draw that wrote it.
    condition: str | None
    draw: int | None
    #: The learner's other note, shown as B, for Part 2.
    other_note_id: str | None
    #: The learner whose notes a Part 2 set compared.
    learner_id: str | None
    state: str
    #: As the rater wrote it on the document.
    date_completed: str | None


@dataclass(frozen=True)
class ComparedLesson:
    """A lesson whose learner notes the study's Part 2 compared."""

    experiment_id: str
    experiment_code: str


@dataclass(frozen=True)
class RaterSchedule:
    """Who rated a lesson in the study, set by set, and which lessons Part 2 compared."""

    sets: list[RatedSet]
    compared_lessons: list[ComparedLesson]


class StudyRecordReader(Protocol):
    async def provenance(
        self, db: AsyncSession, *, experiment_db_id: uuid.UUID, investigation_db_id: uuid.UUID
    ) -> Provenance: ...

    async def schedule(self, db: AsyncSession, plan_version_id: str) -> RaterSchedule: ...

    async def results(self, db: AsyncSession, plan_version_id: str) -> LessonResults: ...
