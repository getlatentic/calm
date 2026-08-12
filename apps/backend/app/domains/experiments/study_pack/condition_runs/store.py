"""Where an experiment's condition runs are kept, and who ends the write.

H1 deliberately uses two transactions. Its inputs are read under one session that
is committed and closed *before* generation starts, because generation is minutes
of model calls and must not hold a transaction open. This store opens a fresh
session afterwards to persist the results. The split is intentional, not an
oversight: a reader who assumes one unit of work spans both will be wrong.
"""

from __future__ import annotations

from collections.abc import Sequence
from contextlib import AbstractAsyncContextManager
from typing import Protocol

from .records import CompletedConditionRun, FailedConditionRun


class ConditionRuns(Protocol):
    """The condition runs belonging to one experiment execution."""

    async def record(
        self,
        *,
        completed: Sequence[CompletedConditionRun],
        failed: Sequence[FailedConditionRun],
    ) -> None: ...


class ExperimentStore(Protocol):
    """One open unit of work over an experiment's records."""

    @property
    def condition_runs(self) -> ConditionRuns: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


class ExperimentStoreFactory(Protocol):
    """Open a fresh unit of work; nothing is written unless someone commits."""

    def __call__(self) -> AbstractAsyncContextManager[ExperimentStore]: ...


async def record_condition_runs(
    open_store: ExperimentStoreFactory,
    *,
    completed: Sequence[CompletedConditionRun],
    failed: Sequence[FailedConditionRun] = (),
) -> None:
    """Record one experiment's whole condition grid, or none of it."""
    async with open_store() as store:
        await store.condition_runs.record(completed=completed, failed=failed)
        await store.commit()
