"""Transaction-lifetime contracts for experiment workflow infrastructure."""

from __future__ import annotations

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.study_pack.infrastructure.sqlalchemy_condition_run_transaction import (
    SqlAlchemyConditionRunTransaction,
)
from app.domains.experiments.study_pack.infrastructure.sqlalchemy_condition_runs import (
    SqlAlchemyConditionRuns,
)


class _FakeSession(AsyncSession):
    def __init__(self) -> None:
        self.commits = 0
        self.rollbacks = 0
        self.closes = 0

    async def commit(self) -> None:
        self.commits += 1

    async def rollback(self) -> None:
        self.rollbacks += 1

    async def close(self) -> None:
        self.closes += 1


class _SessionFactory:
    def __init__(self) -> None:
        self.created: list[_FakeSession] = []

    def __call__(self) -> AsyncSession:
        session = _FakeSession()
        self.created.append(session)
        return session


@pytest.mark.asyncio
async def test_condition_run_unit_of_work_opens_only_when_entered() -> None:
    sessions = _SessionFactory()
    transaction = SqlAlchemyConditionRunTransaction(
        sessions=sessions,
        records=SqlAlchemyConditionRuns(),
    )

    assert sessions.created == []

    async with transaction:
        assert len(sessions.created) == 1
        await transaction.commit()

    assert sessions.created[0].commits == 1
    assert sessions.created[0].rollbacks == 0
    assert sessions.created[0].closes == 1


@pytest.mark.asyncio
async def test_condition_run_unit_of_work_rolls_back_exceptional_writes() -> None:
    sessions = _SessionFactory()
    transaction = SqlAlchemyConditionRunTransaction(
        sessions=sessions,
        records=SqlAlchemyConditionRuns(),
    )

    with pytest.raises(RuntimeError, match="write failed"):
        async with transaction:
            raise RuntimeError("write failed")

    assert sessions.created[0].commits == 0
    assert sessions.created[0].rollbacks == 1
    assert sessions.created[0].closes == 1
