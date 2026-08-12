"""Open short-lived SQLAlchemy transactions for completed condition batches."""

from __future__ import annotations

from collections.abc import Callable, Sequence
from types import TracebackType

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.session import AsyncSessionLocal

from ..condition_runs.records import CompletedConditionRun, FailedConditionRun
from ..condition_runs.transaction import ConditionRunTransaction
from .sqlalchemy_condition_runs import SqlAlchemyConditionRuns


class SqlAlchemyConditionRunTransaction:
    """Own one SQLAlchemy session while a result batch is persisted."""

    def __init__(
        self,
        sessions: Callable[[], AsyncSession],
        records: SqlAlchemyConditionRuns | None = None,
    ) -> None:
        self._sessions = sessions
        self._records = records or SqlAlchemyConditionRuns()
        self._session: AsyncSession | None = None

    async def __aenter__(self) -> SqlAlchemyConditionRunTransaction:
        """Open the SQLAlchemy session used by this transaction."""
        self._session = self._sessions()
        return self

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc_value: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        """Roll back exceptional work and close the SQLAlchemy session."""
        if self._session is None:
            return
        if exc_type is not None:
            await self._session.rollback()
        await self._session.close()

    async def commit(self) -> None:
        if self._session is None:
            raise RuntimeError("condition-run transaction is not active")
        await self._session.commit()

    async def add_completed(self, *, runs: Sequence[CompletedConditionRun]) -> None:
        if self._session is None:
            raise RuntimeError("condition-run transaction is not active")
        await self._records.save_completed(db=self._session, records=runs)

    def add_failed(self, *, run: FailedConditionRun) -> None:
        if self._session is None:
            raise RuntimeError("condition-run transaction is not active")
        self._records.add_failed(db=self._session, record=run)


def open_condition_run_transaction(
    sessions: Callable[[], AsyncSession] = AsyncSessionLocal,
) -> ConditionRunTransaction:
    """Return a fresh SQLAlchemy transaction for one completed result batch."""
    return SqlAlchemyConditionRunTransaction(sessions)
