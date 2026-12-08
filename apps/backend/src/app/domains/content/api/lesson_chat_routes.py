"""Chats about a lesson: list them, start one, send a message to one, and follow one live.

A lesson chat is not tied to one material. Its agent makes and changes the lesson's materials,
and a message can attach materials, each at the version the teacher means.
"""

from __future__ import annotations

import uuid
from typing import NoReturn

from calm.json_types import JsonObject
from fastapi import APIRouter, Depends, Header, HTTPException, Request
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.db.session import AsyncSessionLocal
from app.domains.artefact_revision.application.chat_stream import stream
from app.domains.artefact_revision.application.errors import ArtefactRevisionError
from app.domains.artefact_revision.application.service import ArtefactRevisionService, ChatRecord
from app.domains.artefacts.types.lesson_plan.application.ownership import (
    teacher_owns_lesson_period,
)
from app.domains.content.application.errors import ContentError
from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.content.infrastructure.wiring import (
    CHAT_FEED,
    LESSON_DESK,
    LIVE_CONVERSATIONS,
    build_lesson_chat_service,
)
from app.domains.content_engine.application.chat_title import auto_title
from app.domains.content_engine.application.comments import Comment
from app.domains.content_engine.infrastructure.lesson_chat import ATTACHED, LESSON_CHAT, lesson_key
from app.domains.content_engine.infrastructure.lesson_chat_activity import (
    ChatActivity,
    chat_activity,
)
from app.domains.content_engine.infrastructure.lesson_snapshot import (
    lesson_snapshot,
    plan_id_of_lesson,
)
from app.domains.users.api.guest_routes import counts_as_guest_ask
from app.shared.auth import Actor, actor_for_credentials
from app.shared.authz import enforce, requires
from app.shared.roles import ROLE_TEACHER
from app.shared.schema_base import UtcDatetime

router = APIRouter(prefix="/lessons", tags=["lesson-chats"])

MAX_MESSAGE = 4000
MOST_ATTACHED = 12


class LessonChatResponse(BaseModel):
    chat_id: str
    #: Named from the first message; none until one is sent.
    title: str | None
    created_by: str | None
    created_at: UtcDatetime
    #: The last thing said or done in the chat; its start while nothing has been.
    last_at: UtcDatetime
    #: The materials the chat made or changed, by content id.
    materials: list[str]
    working: bool

    @classmethod
    def of(
        cls, chat: ChatRecord, lesson_id: str, activity: ChatActivity | None = None
    ) -> LessonChatResponse:
        return cls(
            chat_id=chat.chat_id,
            title=chat.title,
            created_by=chat.created_by,
            created_at=chat.created_at,
            last_at=(activity.last_at if activity and activity.last_at else chat.created_at),
            materials=list(activity.materials) if activity else [],
            working=bool(LESSON_DESK.standing(lesson_id, chat.chat_id).get("working")),
        )


class NewLessonChat(BaseModel):
    title: str | None = Field(None, min_length=1, max_length=200)


class Attachment(BaseModel):
    """A material the teacher attaches to a message, at the version she means."""

    content_id: str = Field(..., max_length=64)
    version: int = Field(..., ge=1)


class LessonMessage(BaseModel):
    text: str = Field(..., min_length=1, max_length=MAX_MESSAGE)
    attached: list[Attachment] = Field(default_factory=list, max_length=MOST_ATTACHED)


class Accepted(BaseModel):
    waiting: int


class Stopped(BaseModel):
    #: Whether a turn was in progress and was stopped.
    stopped: bool
    #: How many messages that had not begun were dropped.
    dropped: int


def _raise(error: ArtefactRevisionError) -> NoReturn:
    raise HTTPException(status_code=error.status_code, detail=error.detail) from error


async def _owned(actor: Actor, db: AsyncSession, lesson_id: str) -> str:
    """The lesson as its chats name it; refused if there is none or it is not the teacher's."""
    key = lesson_key(lesson_id)
    if key is None:
        raise HTTPException(status_code=404, detail="lesson_not_found")
    if actor.role == ROLE_TEACHER and actor.teacher_id is not None:
        if not await teacher_owns_lesson_period(
            db, teacher_id=actor.teacher_id, lesson_period_id=uuid.UUID(key)
        ):
            raise HTTPException(status_code=403, detail="not_your_class")
    return key


async def _chat(
    service: ArtefactRevisionService, db: AsyncSession, lesson_id: str, chat_id: str
) -> ChatRecord:
    try:
        return await service.chat_of(
            db=db, artefact_type=LESSON_CHAT, subject_id=lesson_id, chat_id=chat_id
        )
    except ArtefactRevisionError as error:
        _raise(error)


@router.get("/{lesson_id}/chats", response_model=list[LessonChatResponse])
async def list_chats(
    lesson_id: str,
    actor: Actor = Depends(requires(obj="content:*", act="read")),
    db: AsyncSession = Depends(get_db),
) -> list[LessonChatResponse]:
    """Every chat about the lesson, the oldest first."""
    lesson = await _owned(actor, db, lesson_id)
    chats = await build_lesson_chat_service().chats(
        db=db, artefact_type=LESSON_CHAT, subject_id=lesson
    )
    plan_id = await plan_id_of_lesson(db, uuid.UUID(lesson))
    activity = await chat_activity(db, [chat.chat_id for chat in chats], plan_id)
    return [LessonChatResponse.of(chat, lesson, activity.get(chat.chat_id)) for chat in chats]


@router.post("/{lesson_id}/chats", response_model=LessonChatResponse, status_code=201)
async def start_chat(
    lesson_id: str,
    body: NewLessonChat,
    actor: Actor = Depends(requires(obj="artefact_revision:*", act="revise")),
    db: AsyncSession = Depends(get_db),
) -> LessonChatResponse:
    """Start another chat about the lesson, with an agent of its own."""
    lesson = await _owned(actor, db, lesson_id)
    try:
        chat = await build_lesson_chat_service().create_chat(
            db=db,
            artefact_type=LESSON_CHAT,
            subject_id=lesson,
            created_by=actor.display_name,
            title=body.title,
        )
    except ArtefactRevisionError as error:
        _raise(error)
    return LessonChatResponse.of(chat, lesson)


async def _attached(
    db: AsyncSession, lesson_id: str, attachments: list[Attachment]
) -> list[JsonObject]:
    """The attachments as the chat keeps them; each must be a material of this lesson."""
    if not attachments:
        return []
    lesson = await lesson_snapshot(db, SqlAlchemyContentRecords(), lesson_id)
    for item in attachments:
        newest = lesson.newest_version(item.content_id) if lesson else None
        if newest is None or item.version > newest:
            raise HTTPException(status_code=422, detail="attachment_is_not_a_version_of_the_lesson")
    return [dict(item.model_dump()) for item in attachments]


async def _name_after(db: AsyncSession, chat: ChatRecord, text: str) -> None:
    """A chat with no name is named for what it was first asked."""
    title = auto_title(text) if chat.title is None else None
    if title is not None and await build_lesson_chat_service().name_chat_if_unnamed(
        db=db, thread_id=chat.chat_id, title=title
    ):
        await db.commit()


@router.post(
    "/{lesson_id}/chats/{chat_id}/messages",
    response_model=Accepted,
    status_code=202,
    dependencies=[Depends(counts_as_guest_ask)],
)
async def send_message(
    lesson_id: str,
    chat_id: str,
    body: LessonMessage,
    actor: Actor = Depends(requires(obj="artefact_revision:*", act="revise")),
    db: AsyncSession = Depends(get_db),
) -> Accepted:
    """Send a message to the chat's agent. It is taken at once and answered in the background."""
    lesson = await _owned(actor, db, lesson_id)
    chat = await _chat(build_lesson_chat_service(), db, lesson, chat_id)
    attached = await _attached(db, lesson, body.attached)
    await _name_after(db, chat, body.text)
    highlight: JsonObject | None = {ATTACHED: list(attached)} if attached else None
    comment = Comment(body.text.strip(), highlight, actor.display_name)
    try:
        return Accepted(waiting=LESSON_DESK.take(lesson, comment, chat_id))
    except ContentError as error:
        raise HTTPException(status_code=error.status_code, detail=error.detail) from error


@router.post("/{lesson_id}/chats/{chat_id}/stop", response_model=Stopped)
async def stop_chat(
    lesson_id: str,
    chat_id: str,
    actor: Actor = Depends(requires(obj="artefact_revision:*", act="revise")),
    db: AsyncSession = Depends(get_db),
) -> Stopped:
    """Stop what the chat's agent is doing, and drop the messages waiting.

    What the agent already saved stays; the next message goes on from there.
    """
    lesson = await _owned(actor, db, lesson_id)
    await _chat(build_lesson_chat_service(), db, lesson, chat_id)
    dropped = LESSON_DESK.drop_waiting(lesson, chat_id)
    return Stopped(stopped=await LIVE_CONVERSATIONS.stop(chat_id), dropped=dropped)


@router.get("/{lesson_id}/chats/{chat_id}/events")
async def follow_chat(
    request: Request,
    lesson_id: str,
    chat_id: str,
    after: int = 0,
    x_teacher_code: str | None = Header(default=None, alias="x-teacher-code"),
    authorization: str | None = Header(default=None),
) -> StreamingResponse:
    """The chat as a server-sent stream, from the event after ``after``, until the page leaves.

    The caller is checked with a session that is closed before the stream starts, so a page that
    stays open holds no database connection.
    """
    async with AsyncSessionLocal() as db:
        actor = await actor_for_credentials(db, code=x_teacher_code, authorization=authorization)
        await enforce(actor, obj="content:*", act="read", db=db)
        lesson = await _owned(actor, db, lesson_id)
        await _chat(build_lesson_chat_service(), db, lesson, chat_id)
    frames = stream(CHAT_FEED, chat_id, after, request.is_disconnected)
    return StreamingResponse(
        frames,
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )
