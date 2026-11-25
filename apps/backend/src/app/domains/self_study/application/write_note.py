"""Writing a guest's note: the lesson's approved class note adapted to their quick check.

Runs as a job. Each section is saved as soon as it is settled, so the reader fills in while the
rest is written, and no transaction stays open across the model calls.
"""

from __future__ import annotations

import logging
from collections.abc import Awaitable, Callable
from typing import Protocol

from calm.json_types import JsonObject
from calm.learners.building import LearnerStateService
from calm.revision_note.errors import StudentPackGenerationError
from calm.revision_note.learner_state_input import LearnerInputs, learner_inputs_from

from app.domains.self_study.application.types import SessionRecord
from app.domains.self_study.domain.rules import SessionStatus

logger = logging.getLogger(__name__)

#: Told of each step of the note as it is written: the step, its place, and how many there are.
StepWritten = Callable[[JsonObject, int, int], Awaitable[None]]

GENERATION_FAILED = "generation_failed"


class NoteWriter(Protocol):
    async def write(
        self,
        *,
        plan_version_id: str,
        learner: LearnerInputs,
        focal_learner_id: str,
        on_step: StepWritten,
    ) -> JsonObject: ...


class NoteJobStore(Protocol):
    async def job_session(self, session_id: str) -> SessionRecord | None: ...

    async def record_step(
        self, session_id: str, step: JsonObject, index: int, total: int
    ) -> None: ...

    async def finish(self, session_id: str, manifest: JsonObject) -> None: ...

    async def fail(self, session_id: str, reason: str) -> None: ...


def learner_from_check(session: SessionRecord) -> LearnerInputs:
    """What the note is adapted to: the quick check read as a class test is read."""
    state = LearnerStateService().build(
        student_id=session.session_id, student_profile=None, diagnostic_results=session.results
    )
    return learner_inputs_from(state)


class WriteNote:
    def __init__(self, store: NoteJobStore, writer: NoteWriter) -> None:
        self._store = store
        self._writer = writer

    async def __call__(self, session_id: str) -> None:
        session = await self._store.job_session(session_id)
        if session is None or session.status != SessionStatus.WRITING:
            return

        async def on_step(step: JsonObject, index: int, total: int) -> None:
            await self._store.record_step(session_id, step, index, total)

        try:
            manifest = await self._writer.write(
                plan_version_id=session.plan_version_id,
                learner=learner_from_check(session),
                focal_learner_id=session_id,
                on_step=on_step,
            )
        except StudentPackGenerationError as error:
            await self._store.fail(session_id, str(error)[:64])
            return
        except Exception:
            # A guest gets a plain "could not write it" rather than a job that retries forever.
            logger.exception("self-study note failed (session=%s)", session_id)
            await self._store.fail(session_id, GENERATION_FAILED)
            return
        await self._store.finish(session_id, manifest)
