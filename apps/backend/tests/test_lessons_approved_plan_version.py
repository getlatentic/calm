"""A lesson period's approved plan version, which a material made from a plan starts on."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.content_engine.infrastructure.lessons import SqlAlchemyLessons


def _version(
    version_id: str, plan_id: str, status: PlanVersionStatus, approved_day: int | None
) -> PlanVersion:
    return PlanVersion(
        version_id=version_id,
        plan_id=plan_id,
        source_type="engine",
        session_plan={"lesson_plan_objectives": []},
        status=status,
        approved_at=datetime(2026, 11, approved_day, tzinfo=timezone.utc) if approved_day else None,
    )


async def _seed(db: AsyncSession, period: uuid.UUID) -> None:
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    db.add_all(
        [
            LessonPlan(
                plan_id="P-A",
                lesson_period_id=period,
                title="Mean",
                subject="Mathematics",
                track="core",
                grade="JSS1",
            ),
            _version("LPV-OLD", "P-A", PlanVersionStatus.APPROVED, 3),
            _version("LPV-NEW", "P-A", PlanVersionStatus.APPROVED, 9),
            _version("LPV-DRAFT", "P-A", PlanVersionStatus.DRAFT, None),
        ]
    )
    await db.flush()


@pytest.mark.asyncio
async def test_the_latest_approved_version_of_the_lessons_plan_is_found(db) -> None:  # type: ignore[no-untyped-def]
    period = uuid.uuid4()
    await _seed(db, period)

    assert await SqlAlchemyLessons(db).approved_plan_version(period.hex) == "LPV-NEW"


@pytest.mark.asyncio
async def test_a_lesson_with_no_approved_version_has_none(db) -> None:  # type: ignore[no-untyped-def]
    await _seed(db, uuid.uuid4())

    assert await SqlAlchemyLessons(db).approved_plan_version(uuid.uuid4().hex) is None
