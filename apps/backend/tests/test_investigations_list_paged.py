"""The Studies list: running first, then newest, each with its real experiments counted."""

from __future__ import annotations

import uuid
from datetime import timedelta

import pytest
from calm_study.design.types import ExperimentLifecycleStatus, InvestigationStatus
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.infrastructure.models import Experiment, Investigation
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.shared.paging import PageRequest
from app.shared.time import utc_now

pytestmark = pytest.mark.asyncio


def _study(code: str, status: InvestigationStatus, age_days: int) -> Investigation:
    return Investigation(
        investigation_id=f"INV-{code}",
        investigation_code=code,
        title=f"Study {code}",
        status=status,
        created_at=utc_now() - timedelta(days=age_days),
    )


def _experiment(code: str, study: Investigation, *, sandbox: bool = False) -> Experiment:
    return Experiment(
        experiment_id=f"EXP-{code}",
        experiment_code=code,
        investigation_db_id=study.id,
        teacher_workspace_id=uuid.uuid4(),
        lifecycle_status=ExperimentLifecycleStatus.ACTIVE,
        is_sandbox=sandbox,
    )


async def test_running_studies_come_first_with_their_real_experiments_counted(
    db: AsyncSession,
) -> None:
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    ended = _study("ENDED-NEW", InvestigationStatus.ENDED, age_days=0)
    running_old = _study("RUN-OLD", InvestigationStatus.ACTIVE, age_days=5)
    running_new = _study("RUN-NEW", InvestigationStatus.ACTIVE, age_days=1)
    db.add_all([ended, running_old, running_new])
    await db.flush()
    db.add_all(
        [
            _experiment("E1", running_old),
            _experiment("E2", running_old),
            _experiment("E-SANDBOX", running_old, sandbox=True),
            _experiment("E3", ended),
        ]
    )
    await db.flush()

    first, total = await ExperimentRepository(db).page_of_investigations(PageRequest(1, 2))
    last, _ = await ExperimentRepository(db).page_of_investigations(PageRequest(2, 2))

    assert [(study.investigation_code, count) for study, count in first] == [
        ("RUN-NEW", 0),
        ("RUN-OLD", 2),
    ]
    assert [(study.investigation_code, count) for study, count in last] == [("ENDED-NEW", 1)]
    assert total == 3
