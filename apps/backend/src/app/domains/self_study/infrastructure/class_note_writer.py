"""A lesson's class note for self-study, written from its plan by the class-note service."""

from __future__ import annotations

from calm.json_types import JsonObject
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.domains.artefacts.types.post_class_review_pack.application.student_pack_service import (
    StudentPackGenerationService,
)


class ServiceClassNoteWriter:
    def __init__(
        self, service: StudentPackGenerationService, sessions: async_sessionmaker[AsyncSession]
    ) -> None:
        self._service = service
        self._sessions = sessions

    async def class_note(self, plan_version_id: str) -> JsonObject:
        # The service locks the plan version, so guests waiting on one lesson get one note.
        async with self._sessions() as db:
            note = await self._service.ensure_base_artefact(db=db, plan_version_id=plan_version_id)
            return dict(note.manifest or {})
