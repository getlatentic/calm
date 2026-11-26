"""Writing the class note of a lesson that has none, for the guest waiting on it.

Runs as a job. The note is kept as the lesson's class note, so the lesson's next guest opens
it at once; the teacher can review it like any class note.
"""

from __future__ import annotations

import logging
from typing import Protocol

from calm.json_types import JsonObject
from calm.revision_note.errors import StudentPackGenerationError

from app.domains.self_study.application.types import SessionRecord
from app.domains.self_study.domain.rules import SessionStatus

logger = logging.getLogger(__name__)

GENERATION_FAILED = "generation_failed"


class ClassNoteWriter(Protocol):
    async def class_note(self, plan_version_id: str) -> JsonObject:
        """The lesson's class note, written from its plan if it has none yet."""
        ...


class NoteJobStore(Protocol):
    async def job_session(self, session_id: str) -> SessionRecord | None: ...

    async def finish(self, session_id: str, manifest: JsonObject) -> None: ...

    async def fail(self, session_id: str, reason: str) -> None: ...


class WriteNote:
    def __init__(self, store: NoteJobStore, writer: ClassNoteWriter) -> None:
        self._store = store
        self._writer = writer

    async def __call__(self, session_id: str) -> None:
        session = await self._store.job_session(session_id)
        if session is None or session.status != SessionStatus.WRITING:
            return
        try:
            manifest = await self._writer.class_note(session.plan_version_id)
        except StudentPackGenerationError as error:
            await self._store.fail(session_id, str(error)[:64])
            return
        except Exception:
            # A guest gets a plain "could not write it" rather than a job that retries forever.
            logger.exception("self-study note failed (session=%s)", session_id)
            await self._store.fail(session_id, GENERATION_FAILED)
            return
        await self._store.finish(session_id, manifest)
