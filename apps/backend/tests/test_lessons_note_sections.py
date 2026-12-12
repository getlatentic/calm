"""The note slides are made from: the newest version of the lesson's newest note."""

from __future__ import annotations

from datetime import UTC, datetime

import pytest
from calm.specification.types import ArtefactReviewStatus, ArtefactScope, ArtefactType
from sqlalchemy import text

from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.core.infrastructure.versions import record_version
from app.domains.content_engine.infrastructure.lessons import SqlAlchemyLessons

PLAN = "LPV-NOTE-SECTIONS"


def _manifest(body: str) -> dict[str, object]:
    return {"plan_version_id": PLAN, "sections": [{"step_id": "core", "body": body}]}


@pytest.mark.asyncio
async def test_slides_follow_a_note_revised_after_approval(db) -> None:  # type: ignore[no-untyped-def]
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    note = Artefact(
        artefact_id="ART-NOTE-SECTIONS",
        artefact_type=ArtefactType.LESSON_NOTE.value,
        scope=ArtefactScope.CLASS_LEVEL.value,
        plan_version_id=PLAN,
        manifest=_manifest("Approved body."),
        review_status=ArtefactReviewStatus.APPROVED,
        reviewed_at=datetime.now(UTC),
    )
    db.add(note)
    await db.flush()
    lessons = SqlAlchemyLessons(db)

    assert await lessons.note_sections(PLAN) == {"core": "Approved body."}

    await record_version(db, note, _manifest("Revised body."))

    assert note.manifest == _manifest("Approved body.")
    assert await lessons.note_sections(PLAN) == {"core": "Revised body."}
