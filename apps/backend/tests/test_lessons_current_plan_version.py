"""A lesson period's current plan version, which a material made from a plan starts on."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

import pytest
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.content_engine.infrastructure.lessons import SqlAlchemyLessons

Version = tuple[str, PlanVersionStatus, int]


def _version(version_id: str, plan_id: str, status: PlanVersionStatus, day: int) -> PlanVersion:
    approved = status is PlanVersionStatus.APPROVED
    return PlanVersion(
        version_id=version_id,
        plan_id=plan_id,
        source_type="engine",
        session_plan={"lesson_plan_objectives": []},
        status=status,
        created_at=datetime(2026, 11, day, tzinfo=UTC),
        approved_at=datetime(2026, 11, day + 1, tzinfo=UTC) if approved else None,
    )


async def _seed(db: AsyncSession, versions: list[Version]) -> uuid.UUID:
    period = uuid.uuid4()
    plan_id = f"P-{period.hex[:8]}"
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    plan = LessonPlan(
        plan_id=plan_id,
        lesson_period_id=period,
        title="Mean",
        subject="Mathematics",
        track="core",
        grade="JSS1",
    )
    db.add_all([plan, *(_version(v, plan_id, status, day) for v, status, day in versions)])
    await db.flush()
    return period


async def _current(db: AsyncSession, versions: list[Version]) -> str | None:
    period = await _seed(db, versions)
    return await SqlAlchemyLessons(db).current_plan_version(period.hex)


@pytest.mark.asyncio
async def test_the_newest_approved_version_wins_over_a_newer_draft(db) -> None:  # type: ignore[no-untyped-def]
    versions = [
        ("LPV-OLD", PlanVersionStatus.APPROVED, 3),
        ("LPV-NEW", PlanVersionStatus.APPROVED, 9),
        ("LPV-DRAFT", PlanVersionStatus.DRAFT, 12),
    ]
    assert await _current(db, versions) == "LPV-NEW"


@pytest.mark.asyncio
async def test_a_lesson_whose_plan_is_only_drafted_is_made_from_its_newest_draft(db) -> None:  # type: ignore[no-untyped-def]
    versions = [
        ("LPV-D1", PlanVersionStatus.DRAFT, 3),
        ("LPV-D2", PlanVersionStatus.DRAFT, 5),
        ("LPV-GONE", PlanVersionStatus.REJECTED, 8),
    ]
    assert await _current(db, versions) == "LPV-D2"


@pytest.mark.asyncio
async def test_a_lesson_whose_every_version_is_closed_has_none(db) -> None:  # type: ignore[no-untyped-def]
    versions = [
        ("LPV-R", PlanVersionStatus.REJECTED, 3),
        ("LPV-W", PlanVersionStatus.WITHDRAWN, 5),
    ]
    assert await _current(db, versions) is None


@pytest.mark.asyncio
async def test_a_lesson_with_no_plan_has_none(db) -> None:  # type: ignore[no-untyped-def]
    assert await SqlAlchemyLessons(db).current_plan_version(uuid.uuid4().hex) is None
