"""Reads the published study's experiments: those of the study investigation, not sandboxes."""

from __future__ import annotations

from collections.abc import Sequence

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application.published_study import PublishedLesson
from app.domains.experiments.domain.study_release import STUDY_INVESTIGATION_ID
from app.domains.experiments.infrastructure.models import Experiment, Investigation
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.domain import canonical_term_sort_key
from app.domains.teaching.models import TeacherWorkspace
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork


def _published() -> Select[tuple[Experiment]]:
    return (
        select(Experiment)
        .join(Investigation, Investigation.id == Experiment.investigation_db_id)
        .where(
            Investigation.investigation_id == STUDY_INVESTIGATION_ID,
            Experiment.is_sandbox.is_(False),
        )
    )


def _teaching_order(lesson: PublishedLesson) -> tuple[int, str, int]:
    return (*canonical_term_sort_key(lesson.term), lesson.week or 0)


class SqlAlchemyPublishedStudy:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def experiment_is_published(self, experiment_id: str) -> bool:
        query = _published().where(Experiment.experiment_id == experiment_id).limit(1)
        return (await self._db.execute(query)).first() is not None

    async def lessons_are_published(self, plan_version_ids: Sequence[str]) -> bool:
        wanted = set(plan_version_ids)
        if not wanted:
            return False
        query = (
            _published()
            .with_only_columns(func.count(func.distinct(Experiment.plan_version_id)))
            .where(Experiment.plan_version_id.in_(wanted))
        )
        return (await self._db.scalar(query)) == len(wanted)

    async def lessons(self) -> list[PublishedLesson]:
        query = (
            _published()
            .with_only_columns(
                Experiment.experiment_id,
                LessonPeriod.title,
                TermClassSubject.term,
                SchemeOfWork.week_number,
            )
            .outerjoin(LessonPeriod, LessonPeriod.id == Experiment.lesson_period_id)
            .outerjoin(SchemeOfWork, SchemeOfWork.id == LessonPeriod.scheme_of_work_id)
            .join(TeacherWorkspace, TeacherWorkspace.id == Experiment.teacher_workspace_id)
            .join(TermClassSubject, TermClassSubject.id == TeacherWorkspace.term_class_subject_id)
        )
        rows = (await self._db.execute(query)).all()
        lessons = [
            PublishedLesson(
                experiment_id=experiment_id,
                lesson_title=title or experiment_id,
                term=term,
                week=week,
            )
            for experiment_id, title, term, week in rows
        ]
        return sorted(lessons, key=_teaching_order)
