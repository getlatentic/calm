"""The MSc study's ratings of its revision notes, as its raters recorded them."""

from __future__ import annotations

from dataclasses import dataclass
from typing import Protocol

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.evaluation.application.study_results import LessonResults


@dataclass(frozen=True)
class CriterionScore:
    """Part 1: a rater's 1–5 on one criterion for one of the note's objectives."""

    rater: str
    packet: str
    objective_index: int
    lesson_objective_id: str
    #: The objective as the lesson plan words it, which the scoring page named.
    objective_text: str | None
    criterion_id: str
    score: int
    comment: str | None


@dataclass(frozen=True)
class ComparativeJudgement:
    """Part 2: a rater's choice between this note and the learner's other one."""

    rater: str
    packet: str
    #: Where this note sat in front of the rater, A or B.
    shown_as: str
    other_note_id: str
    #: The objective's number among those the set compared, not in the lesson.
    objective_index: int
    lesson_objective_id: str | None
    objective_text: str | None
    criterion_id: str
    choice: str
    favoured_condition: str | None
    comment: str | None


@dataclass(frozen=True)
class RatingDocument:
    """A returned rating document that rated the note: when, and the rater's closing comment."""

    rater: str
    #: The rater's profile, e.g. "Study rater 2".
    rater_name: str
    packet: str
    #: Where the note sat in a Part 2 comparison, A or B; none for Part 1.
    shown_as: str | None
    #: ``complete``, ``partial`` or ``untouched``.
    state: str
    marks: int
    rows_unanswered: int
    date_completed: str | None
    closing_comment: str | None


@dataclass(frozen=True)
class StudyRatings:
    scores: list[CriterionScore]
    judgements: list[ComparativeJudgement]
    documents: list[RatingDocument]


@dataclass(frozen=True)
class StudyRatingsTally:
    """How much the study's raters recorded about one lesson's revision notes."""

    plan_version_id: str
    scores: int
    judgements: int
    raters: int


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


class StudyRatingsReader(Protocol):
    async def for_note(self, db: AsyncSession, note_id: str) -> StudyRatings: ...

    async def tally(
        self, db: AsyncSession, plan_version_ids: list[str]
    ) -> list[StudyRatingsTally]: ...

    async def schedule(self, db: AsyncSession, plan_version_id: str) -> RaterSchedule: ...

    async def results(self, db: AsyncSession, plan_version_id: str) -> LessonResults: ...
