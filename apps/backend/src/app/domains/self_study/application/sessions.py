"""Starting a guest's session on a lesson: the quick check drawn from its own class test."""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

from app.domains.self_study.application.errors import NOT_OFFERED, TOO_MANY, SelfStudyError
from app.domains.self_study.application.topics import offered, quick_check
from app.domains.self_study.application.types import (
    CheckQuestion,
    OfferedLesson,
    SessionRecord,
    SessionView,
)
from app.domains.self_study.application.views import session_view
from app.domains.self_study.domain.rules import (
    SESSIONS_PER_GUEST,
    WINDOW,
    CheckKind,
    SessionStatus,
)


class SessionStartStore(Protocol):
    async def offered_lesson(self, plan_version_id: str) -> OfferedLesson | None: ...

    async def sessions_by_guest_since(self, guest_id: str, since: datetime) -> int: ...

    def add_session(self, record: SessionRecord) -> None: ...

    async def commit(self) -> None: ...

    async def rollback(self) -> None: ...


@dataclass(frozen=True)
class StartSessionInput:
    guest_id: str
    plan_version_id: str
    now: datetime


class StartSession:
    def __init__(self, store: SessionStartStore) -> None:
        self._store = store

    async def __call__(self, request: StartSessionInput) -> SessionView:
        lesson = await self._store.offered_lesson(request.plan_version_id)
        if lesson is None or not offered(lesson):
            raise SelfStudyError(NOT_OFFERED)
        recent = await self._store.sessions_by_guest_since(request.guest_id, request.now - WINDOW)
        if recent >= SESSIONS_PER_GUEST:
            raise SelfStudyError(TOO_MANY)
        check = quick_check(lesson)
        record = SessionRecord(
            session_id=uuid.uuid4().hex,
            guest_id=request.guest_id,
            plan_version_id=request.plan_version_id,
            title=lesson.topic.title,
            status=SessionStatus.CHECKING,
            check_kind=check.kind,
            item_ids=check.item_ids,
            results=None,
            bands=None,
            questions_correct=None,
            questions_total=None,
            sections_total=None,
            steps=[],
            manifest=None,
            sections_read=0,
            failure=None,
            created_at=request.now,
        )
        self._store.add_session(record)
        await self._store.commit()
        return session_view(record, check_questions(lesson, record))


def check_questions(lesson: OfferedLesson, session: SessionRecord) -> list[CheckQuestion]:
    """The questions in the order asked. A choice question never carries its answer key."""
    if session.check_kind == CheckKind.SELF_MARKED:
        open_ = {question.item_id: question for question in lesson.open_questions}
        return [
            CheckQuestion(
                item_id=item_id,
                kind=CheckKind.SELF_MARKED,
                stem=open_[item_id].text,
                options=None,
                answer=open_[item_id].answer,
            )
            for item_id in session.item_ids
            if item_id in open_
        ]
    items = {item.item_id: item for item in lesson.items}
    return [
        CheckQuestion(
            item_id=item_id,
            kind=CheckKind.CHOICE,
            stem=items[item_id].stem,
            options=items[item_id].options,
            answer=None,
        )
        for item_id in session.item_ids
        if item_id in items
    ]
