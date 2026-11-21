"""Every change to a material is a version; an approved version stays what learners see."""

from __future__ import annotations

import pytest
from calm.specification.types import ArtefactReviewStatus
from sqlalchemy import text

from app.domains.artefacts.core.application.service import ArtefactApplicationError
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.core.infrastructure.repository import ArtefactRepository
from app.domains.artefacts.core.infrastructure.wiring import build_lifecycle_manager
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent

ITEM = "AT-versions-1"


async def _seed(db) -> None:  # type: ignore[no-untyped-def]
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    db.add_all(
        [
            PlanVersion(
                version_id="LPV-V1",
                plan_id="P-V1",
                source_type="generated",
                session_plan={},
                status=PlanVersionStatus.APPROVED,
            ),
            Artefact(
                artefact_id=ITEM,
                artefact_type="slide_deck",
                scope="class_level",
                plan_version_id="LPV-V1",
                manifest={"title": "one"},
                review_status=ArtefactReviewStatus.PENDING,
            ),
        ]
    )
    await db.flush()


async def _row(db) -> Artefact:  # type: ignore[no-untyped-def]
    found = await ArtefactRepository().get_artefact_for_update(db, ITEM)
    assert found is not None
    return found


@pytest.mark.asyncio
async def test_before_an_approval_each_change_is_the_new_version_learners_would_see(db) -> None:
    await _seed(db)
    content = SqlAlchemyEngineContent(db)

    await content.replace(ITEM, {"title": "two"})
    await content.replace(ITEM, {"title": "two"})  # unchanged: no version

    row = await _row(db)
    history = await ArtefactRepository().history(db, ITEM)
    assert (row.version, row.manifest, row.review_status) == (
        2,
        {"title": "two"},
        ArtefactReviewStatus.PENDING,
    )
    assert history is not None and history.approved is None
    assert [(v.number, v.based_on) for v in history.versions] == [(1, None), (2, 1)]
    assert await ArtefactRepository().version_body(db, ITEM, 1) == {"title": "one"}


@pytest.mark.asyncio
async def test_a_change_to_approved_work_is_a_draft_beside_it_until_that_draft_is_approved(
    db,
) -> None:
    await _seed(db)
    content = SqlAlchemyEngineContent(db)
    manager = build_lifecycle_manager()
    await manager.approve_artefact(db=db, artefact_id=ITEM, reviewed_by="T", expected_version=1)

    await content.replace(ITEM, {"title": "three"})

    row = await _row(db)
    assert (row.version, row.manifest, row.review_status) == (
        1,
        {"title": "one"},
        ArtefactReviewStatus.APPROVED,
    )
    history = await ArtefactRepository().history(db, ITEM)
    assert history is not None and history.approved == 1
    assert [(v.number, v.based_on) for v in history.versions] == [(1, None), (2, 1)]

    approved = await manager.approve_artefact(
        db=db, artefact_id=ITEM, reviewed_by="T", expected_version=2
    )
    assert (approved.version, approved.manifest, approved.review_status) == (
        2,
        {"title": "three"},
        ArtefactReviewStatus.APPROVED,
    )
    approvals = await ArtefactRepository().list_approvals(db, ITEM)
    assert sorted(a.approved_version for a in approvals) == [1, 2]


@pytest.mark.asyncio
async def test_a_version_never_made_cannot_be_approved(db) -> None:
    await _seed(db)
    with pytest.raises(ArtefactApplicationError) as refused:
        await build_lifecycle_manager().approve_artefact(
            db=db, artefact_id=ITEM, reviewed_by="T", expected_version=9
        )
    assert (refused.value.status_code, refused.value.detail) == (409, "artefact_changed")
