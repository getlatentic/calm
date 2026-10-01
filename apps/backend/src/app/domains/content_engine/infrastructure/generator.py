"""Generate content of any engine type: the content service's generator for every one."""

from __future__ import annotations

import uuid
from collections.abc import Awaitable, Callable

from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.chat_feed import ChatFeed
from app.domains.content.application.errors import ContentError
from app.domains.content.application.generation import GenerationChoices
from app.domains.content.domain.types import Level
from app.domains.content_engine.infrastructure.chat import HeldTap
from app.domains.content_engine.infrastructure.checker import CheckerStoppedError
from app.domains.content_engine.infrastructure.engine import (
    Built,
    Engine,
    EngineIncompleteError,
    EngineRefusedError,
    Request,
)
from app.domains.content_engine.infrastructure.tap import ChatEvent, tapping
from app.domains.content_engine.infrastructure.writer import WriterStoppedError
from app.shared.json_types import JsonObject

#: Opens the content's own chat, for the agent kept under a key, and says what the chat is.
OpenChat = Callable[[AsyncSession, str, str], Awaitable[str]]


class EngineGenerator:
    def __init__(
        self, engine: Engine, feed: ChatFeed | None = None, open_chat: OpenChat | None = None
    ) -> None:
        """With ``feed`` and ``open_chat``, what the agent did is kept as the content's own chat."""
        self._engine = engine
        self._feed = feed
        self._open_chat = open_chat

    def check(self, level: Level, choices: GenerationChoices) -> None:
        if level is not Level.CLASS:
            raise ContentError(422, "engine_types_are_class_level_only")

    async def generate(
        self,
        db: AsyncSession,
        *,
        plan_version_id: str,
        type: str,
        level: Level,
        choices: GenerationChoices,
    ) -> str:
        self.check(level, choices)
        kept, held = f"new-{uuid.uuid4().hex}", HeldTap()
        request = Request(
            type=type, plan_version_id=plan_version_id, feedback=choices.instructions or ""
        )
        try:
            with tapping(held):
                built = await self._engine.build_kept(request, key=kept)
        except EngineRefusedError as error:
            raise ContentError(422, str(error)) from error
        except (EngineIncompleteError, WriterStoppedError, CheckerStoppedError) as error:
            raise ContentError(502, str(error)) from error
        # The engine stores the content in sessions of its own. Ending this session's
        # transaction lets its next read see the new row under repeatable read.
        await db.commit()
        await self._keep_chat(db, built, kept, held, choices.instructions)
        return built.saved_as

    async def _keep_chat(
        self, db: AsyncSession, built: Built, kept: str, held: HeldTap, instructions: str | None
    ) -> None:
        """Make the agent's work the content's first chat, which its comments continue."""
        if self._feed is None or self._open_chat is None:
            return
        chat = await self._open_chat(db, built.saved_as, kept)
        events = [
            *([ChatEvent("user_message", {"text": instructions})] if instructions else []),
            *held.held,
            ChatEvent("turn_done", _done(built)),
            ChatEvent("view", {"tool": "show_content", "input": {"content_id": built.saved_as}}),
        ]
        for event in events:
            await self._feed.record(chat, event.kind, event.data)


def _done(built: Built) -> JsonObject:
    done: JsonObject = {"summary": built.summary, "changed": True}
    if built.version is not None:
        done["version"] = built.version
    return done
