"""Transaction boundary for persisting a completed experiment batch."""

from __future__ import annotations

from collections.abc import Sequence
from types import TracebackType
from typing import Protocol

from .records import CompletedConditionRun, FailedConditionRun


class ConditionRunTransaction(Protocol):
    """Atomically persist the observations produced by one workflow run."""

    async def add_completed(self, *, runs: Sequence[CompletedConditionRun]) -> None: ...

    def add_failed(self, *, run: FailedConditionRun) -> None: ...

    async def __aenter__(self) -> ConditionRunTransaction:
        """Open the persistence transaction."""
        ...

    async def __aexit__(
        self,
        exc_type: type[BaseException] | None,
        exc_value: BaseException | None,
        traceback: TracebackType | None,
    ) -> None:
        """Close the persistence unit of work."""
        ...

    async def commit(self) -> None: ...


class OpenConditionRunTransaction(Protocol):
    """Open a fresh transaction for one completed result batch."""

    def __call__(self) -> ConditionRunTransaction: ...
