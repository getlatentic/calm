"""Lesson previews: the plan versions compiled into a class pack, newest first, a page at a time.

A version without a compiled pack never takes a place on a page, however recent it is.
"""

from __future__ import annotations

import uuid
from datetime import timedelta

import pytest
from calm.specification.types import ArtefactReviewStatus, ArtefactScope, ArtefactType
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.artefacts.types.lesson_plan.infrastructure.repository import (
    page_of_compiled_plan_versions,
)
from app.shared.paging import PageRequest
from app.shared.time import utc_now

pytestmark = pytest.mark.asyncio


def _version(name: str, *, age_days: int, compiled: bool) -> list[object]:
    rows: list[object] = [
        LessonPlan(
            plan_id=f"P-{name}",
            lesson_period_id=uuid.uuid4(),
            title=name,
            subject="Mathematics",
            track="General",
            grade="JSS1",
        ),
        PlanVersion(
            version_id=f"LPV-{name}",
            plan_id=f"P-{name}",
            source_type="manual",
            session_plan={"subject": "Mathematics", "grade": "JSS1", "topic": name},
            status=PlanVersionStatus.APPROVED,
            created_at=utc_now() - timedelta(days=age_days),
        ),
    ]
    if compiled:
        rows.append(
            Artefact(
                artefact_id=f"AT-{name}",
                artefact_type=ArtefactType.POST_CLASS_REVIEW_PACK.value,
                scope=ArtefactScope.CLASS_LEVEL.value,
                plan_version_id=f"LPV-{name}",
                manifest={"sections": []},
                review_status=ArtefactReviewStatus.PENDING,
            )
        )
    return rows


async def test_only_compiled_lessons_are_paged_newest_first(db: AsyncSession) -> None:
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    db.add_all(
        [
            *_version("Draft-only", age_days=0, compiled=False),
            *_version("Fractions", age_days=1, compiled=True),
            *_version("Decimals", age_days=2, compiled=True),
            *_version("Integers", age_days=3, compiled=True),
        ]
    )
    await db.flush()
    filters = {"subject": "Mathematics", "track": None, "grade": None, "term": None, "week": None}

    first, total = await page_of_compiled_plan_versions(db, PageRequest(1, 2), **filters)
    last, _ = await page_of_compiled_plan_versions(db, PageRequest(2, 2), **filters)

    assert [version.version_id for version, *_ in first] == ["LPV-Fractions", "LPV-Decimals"]
    assert [version.version_id for version, *_ in last] == ["LPV-Integers"]
    assert total == 3
