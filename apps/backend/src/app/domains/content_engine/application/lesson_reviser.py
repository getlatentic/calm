"""A lesson chat's messages, taken as turns of the chat, for the comment desk to work through."""

from __future__ import annotations

from collections.abc import Callable

from calm.json_types import JsonObject
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.errors import ArtefactRevisionError
from app.domains.artefact_revision.application.service import (
    ArtefactRevisionService,
    RevisionRecord,
)
from app.domains.content.application.errors import ContentError


class LessonReviser:
    """Answers a message in a lesson chat: ``content_id`` is the lesson, ``chat_id`` the chat."""

    def __init__(self, service: Callable[[], ArtefactRevisionService]) -> None:
        self._service = service

    async def revise(  # noqa: PLR0913  (the desk's reviser takes what a comment carries)
        self,
        db: AsyncSession,
        *,
        content_id: str,
        feedback: str,
        requested_by: str | None,
        highlight: JsonObject | None = None,
        chat_id: str | None = None,
        base_version: int | None = None,
    ) -> RevisionRecord:
        if chat_id is None:
            raise ContentError(422, "a_lesson_message_names_its_chat")
        try:
            turn, _ = await self._service().submit_turn(
                db=db, thread_id=chat_id, instruction=feedback, highlight=highlight
            )
        except ArtefactRevisionError as error:
            raise ContentError(error.status_code, error.detail) from error
        return RevisionRecord(
            turn_number=turn.turn_number,
            instruction=turn.instruction,
            summary=turn.summary,
            result_version_id=turn.result_version_id,
            created_at=turn.created_at,
            highlight=turn.highlight,
        )
