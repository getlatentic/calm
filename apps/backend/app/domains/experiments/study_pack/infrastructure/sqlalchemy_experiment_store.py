"""Open short-lived SQLAlchemy units of work for one condition-run batch."""

from __future__ import annotations

from collections.abc import AsyncIterator, Callable
from contextlib import asynccontextmanager

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal
from app.domains.experiments.application.store import ExperimentStoreFactory
from app.domains.experiments.infrastructure.repository import ExperimentRepository

from .sqlalchemy_condition_runs import SqlAlchemyConditionRuns


class SqlAlchemyExperimentStore:
    """One SQLAlchemy session, exposed as an experiment unit of work."""

    def __init__(self, session: AsyncSession) -> None:
        self._session = session
        self._experiments = ExperimentRepository(session)
        self._condition_runs = SqlAlchemyConditionRuns(session)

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
) -> AsyncIterator[SqlAlchemyExperimentStore]:
    """Open one session for a batch: roll back on error, and never auto-commit."""
    async with sessions() as session:
        store = SqlAlchemyExperimentStore(session)
        try:
            yield store
        except BaseException:
            await store.rollback()
            raise


_conforms: ExperimentStoreFactory = open_experiment_store
