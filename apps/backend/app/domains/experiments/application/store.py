"""The experiments unit of work: who owns a transaction, and what it holds.

A repository defines queries and owns no lifetime; a store owns the session and
ends it. They are separated because transaction boundaries and query definitions
change for different reasons — a read-only consumer depends on
``ExperimentRepositoryPort`` and so cannot commit, which is a guarantee in the
signature rather than a convention.

H1 spans two stores deliberately. Its inputs are read and committed through the
first, which is released *before* generation because generation is minutes of
model calls and must not hold a transaction open; a second is opened afterwards
to record what was produced. Opening a store is therefore the transaction
boundary, and a reader who assumes one spans both will be wrong.
"""

from __future__ import annotations

from contextlib import AbstractAsyncContextManager
from typing import TYPE_CHECKING, Protocol

if TYPE_CHECKING:
    from app.domains.experiments.application.ports import ExperimentRepositoryPort
    from app.domains.experiments.study_pack.condition_runs.store import ConditionRuns


class ExperimentStore(Protocol):
    """One open unit of work over an experiment's records."""

    @property
    def experiments(self) -> ExperimentRepositoryPort: ...

    @property
    def condition_runs(self) -> ConditionRuns: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


class ExperimentStoreFactory(Protocol):
    """Open a fresh unit of work; nothing is written unless someone commits."""

    def __call__(self) -> AbstractAsyncContextManager[ExperimentStore]: ...
