"""Reads the published study's experiments: those of the study investigation, not sandboxes."""

from __future__ import annotations

from collections.abc import Sequence

from sqlalchemy import Select, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application.published_study import PublishedExperiment
from app.domains.experiments.domain.study_release import STUDY_INVESTIGATION_ID
from app.domains.experiments.infrastructure.models import Experiment, Investigation


def _published() -> Select[tuple[Experiment]]:
    return (
        select(Experiment)
        .join(Investigation, Investigation.id == Experiment.investigation_db_id)
        .where(
            Investigation.investigation_id == STUDY_INVESTIGATION_ID,
            Experiment.is_sandbox.is_(False),
        )
    )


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

    async def published_plan_version_ids(self) -> list[str]:
        query = _published().with_only_columns(Experiment.plan_version_id).distinct()
        return [pv for (pv,) in (await self._db.execute(query)).all() if pv is not None]

    async def lesson_experiments(self) -> list[Experiment]:
        """The published experiments that have a lesson, one row each."""
        query = _published().where(Experiment.plan_version_id.is_not(None))
        return list((await self._db.execute(query)).scalars())

    async def experiments(self) -> list[PublishedExperiment]:
        query = _published().with_only_columns(
            Experiment.experiment_id, Experiment.lesson_period_id
        )
        return [
            PublishedExperiment(experiment_id=experiment_id, lesson_period_id=lesson_period_id)
            for experiment_id, lesson_period_id in (await self._db.execute(query)).all()
        ]
