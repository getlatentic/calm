"""Open short-lived SQLAlchemy units of work for one condition-run batch.

The composition root for the experiments store, which is why this is the one
module on this side that names the artefacts adapter. Keeping it out of
``study_pack`` matters: artefacts reads ``study_pack``'s pack schemas, so a
review-pack import from inside ``study_pack`` would close a cycle.
"""

from __future__ import annotations

from collections.abc import AsyncGenerator, Callable
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal
from app.domains.artefacts.types.post_class_review_pack.infrastructure.condition_run_artefact import (  # noqa: E501
    ReviewPackArtefacts,
)
from app.domains.experiments.application.store import ExperimentStoreFactory
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.experiments.study_pack.infrastructure.sqlalchemy_condition_runs import (
    SqlAlchemyConditionRuns,
)


class SqlAlchemyExperimentStore:
    """One SQLAlchemy session, exposed as an experiment unit of work."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._experiments = ExperimentRepository(session)
        self._condition_runs = SqlAlchemyConditionRuns(session, ReviewPackArtefacts(session))

    @property
    def experiments(self) -> ExperimentRepository:
        return self._experiments

    @property
    def condition_runs(self) -> SqlAlchemyConditionRuns:
        return self._condition_runs

    async def commit(self) -> None:
        await self._session.commit()

    async def rollback(self) -> None:
        await self._session.rollback()


@asynccontextmanager
async def open_experiment_store(
    sessions: Callable[[], AsyncSession] = AsyncSessionLocal,
) -> AsyncGenerator[SqlAlchemyExperimentStore]:
    """Open one session for a batch: roll back on error, and never auto-commit."""
    async with sessions() as session:
        store = SqlAlchemyExperimentStore(session)
        try:
            yield store
        except BaseException:
            await store.rollback()
            raise


_conforms: ExperimentStoreFactory = open_experiment_store
