"""A lesson's revision notes, read through the artefacts application."""

from __future__ import annotations

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.domain.types import ArtefactType
from app.domains.artefacts.core.infrastructure.wiring import build_artefact_service
from app.domains.artefacts.types.post_class_review_pack.domain.reading import for_reading
from app.domains.experiments.application.study_record import LessonNote


class StudyNotes:
    def __init__(self, db: AsyncSession) -> None:
        self._db = db

    async def note(self, artefact_id: str) -> LessonNote | None:
        artefact = await build_artefact_service().get_artefact(db=self._db, artefact_id=artefact_id)
        if artefact is None or artefact.artefact_type != ArtefactType.POST_CLASS_REVIEW_PACK.value:
            return None
        return LessonNote(
            plan_version_id=artefact.plan_version_id, manifest=for_reading(artefact.manifest)
        )
