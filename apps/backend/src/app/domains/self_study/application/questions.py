"""A guest's question about one section of their note, answered from that section alone."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from calm.json_types import JsonObject

from app.domains.self_study.application.errors import (
    NOT_FOUND,
    NOT_READY,
    TOO_MANY,
    UNKNOWN_SECTION,
    SelfStudyError,
)
from app.domains.self_study.application.types import SessionRecord, TutorReply
from app.domains.self_study.domain.rules import QUESTIONS_PER_GUEST, WINDOW, SessionStatus


class NoteTutor(Protocol):
    async def answer(
        self, *, manifest: JsonObject, step: JsonObject, question: str
    ) -> TutorReply: ...


class QuestionStore(Protocol):
    async def guest_session(self, guest_id: str, session_id: str) -> SessionRecord | None: ...

    async def questions_by_guest_since(self, guest_id: str, since: datetime) -> int: ...

    def add_question(
        self,
        *,
        question_id: str,
        session_id: str,
        step_id: str,
        question: str,
        reply: TutorReply,
        now: datetime,
    ) -> None: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


@dataclass(frozen=True)
class AskAboutNoteInput:
    guest_id: str
    session_id: str
    step_id: str
    question: str
    now: datetime


class AskAboutNote:
    def __init__(self, store: QuestionStore, tutor: NoteTutor) -> None:
        self._store = store
        self._tutor = tutor

    async def __call__(self, request: AskAboutNoteInput) -> TutorReply:
        session = await self._store.guest_session(request.guest_id, request.session_id)
        if session is None:
            raise SelfStudyError(NOT_FOUND)
        if session.status != SessionStatus.READY or session.manifest is None:
            raise SelfStudyError(NOT_READY)
        step = _step(session.manifest, request.step_id)
        if step is None:
            raise SelfStudyError(UNKNOWN_SECTION)
        asked = await self._store.questions_by_guest_since(request.guest_id, request.now - WINDOW)
        if asked >= QUESTIONS_PER_GUEST:
            raise SelfStudyError(TOO_MANY)
        reply = await self._tutor.answer(
            manifest=session.manifest, step=step, question=request.question
        )
        self._store.add_question(
            question_id=uuid.uuid4().hex,
            session_id=session.session_id,
            step_id=request.step_id,
            question=request.question,
            reply=reply,
            now=request.now,
        )
        await self._store.commit()
        return reply


def _step(manifest: JsonObject, step_id: str) -> JsonObject | None:
    steps = manifest.get("steps")
    for step in steps if isinstance(steps, list) else []:
        if isinstance(step, dict) and step.get("step_id") == step_id:
            return step
    return None
