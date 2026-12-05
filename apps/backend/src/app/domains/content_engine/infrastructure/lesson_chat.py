"""A chat about one lesson: its agent makes and changes any of the lesson's materials.

The chat is a revision thread of type ``lesson`` whose subject is the lesson. Each message tells
the agent the lesson as it stands and the materials the teacher attached, each at the version she
means. What the chat made in a turn is read back from the versions it recorded, so the chat shows
exactly what changed, whatever the agent says.
"""

from __future__ import annotations

import asyncio
import uuid
from collections.abc import AsyncGenerator, Callable, Coroutine
from contextlib import AbstractAsyncContextManager, AsyncExitStack, asynccontextmanager
from dataclasses import dataclass
from typing import Protocol

from calm.drafts.draft import DraftStatus
from calm.drafts.turn import TurnStoppedError
from calm.engine.live import LiveConversations, Speaker, TooManyConversationsError
from calm.engine.loop import Built, Said, WriterStoppedError
from calm.engine.tap import AgentChatEvent, Tap
from calm.json_types import JsonObject
from mcp import Client
from mcp.server import MCPServer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.chat_feed import ChatFeed
from app.domains.artefact_revision.application.executor import RevisionExecutionOutcome
from app.domains.artefact_revision.models.revision import RevisionThread
from app.domains.artefacts.core.infrastructure.models import ContentVersion
from app.domains.artefacts.types.lesson_plan.infrastructure.versions import plan_history
from app.domains.content.application.records import ContentRecords
from app.domains.content_engine.application.comments import Sessions
from app.domains.content_engine.infrastructure.chat import ThreadTap
from app.domains.content_engine.infrastructure.harness.lesson_brief import lesson_message
from app.domains.content_engine.infrastructure.harness.opencode_feed import CHOOSE_VERSION
from app.domains.content_engine.infrastructure.lesson_snapshot import (
    lesson_snapshot,
    plan_id_of_lesson,
)
from app.domains.content_engine.infrastructure.models import ContentDraftRecord
from app.domains.content_engine.infrastructure.revision import WHICH_VERSION
from app.domains.content_engine.mcp.caller import as_the_app, chosen_in, in_chat

#: The thread type of a lesson's chats.
LESSON_CHAT = "lesson"
#: What a message's ``highlight`` holds for a lesson chat: the materials attached to it.
ATTACHED = "attached"


def lesson_key(lesson_id: str) -> str | None:
    """The one way a lesson is named for its chats, however it was written; none if it is no id."""
    try:
        return uuid.UUID(lesson_id).hex
    except ValueError:
        return None


#: How many times a turn that ends with an unsaved draft is sent back to the agent.
NUDGES = 2

#: A version a chat made: a content item and the number of the version.
Made = tuple[str, int]


def attachments(highlight: JsonObject | None) -> list[JsonObject]:
    """The materials a message attaches, each ``{content_id, version}``; none when it has none."""
    attached = (highlight or {}).get(ATTACHED)
    return (
        [item for item in attached if isinstance(item, dict)] if isinstance(attached, list) else []
    )


def chosen_bases(highlight: JsonObject | None) -> frozenset[tuple[str, int]]:
    """The ``(content_id, version)`` pairs a message attaches: the versions she chose."""
    chosen: set[tuple[str, int]] = set()
    for item in attachments(highlight):
        content_id, version = item.get("content_id"), item.get("version")
        if isinstance(content_id, str) and isinstance(version, int):
            chosen.add((content_id, version))
    return frozenset(chosen)


async def versions_made_in(db: AsyncSession, chat_id: str, lesson_id: str) -> set[Made]:
    """Every version of any material, and of the lesson's plan, that the chat made.

    The lesson's plan is looked for now, not before the chat began: the chat may have made it.
    """
    plan_id = await plan_id_of_lesson(db, uuid.UUID(lesson_id))
    rows = await db.execute(
        select(ContentVersion.artefact_id, ContentVersion.number).where(
            ContentVersion.chat_id == chat_id
        )
    )
    made = {(artefact_id, number) for artefact_id, number in rows.all()}
    history = await plan_history(db, plan_id) if plan_id else None
    if history is not None:
        made |= {(plan_id, v.number) for v in history.versions if plan_id and v.chat_id == chat_id}
    return made


class KeptAgent(Protocol):
    """An agent kept for a chat: it takes messages one after another and can be stopped."""

    async def say(self, text: str) -> str:
        """Answer one message with what the agent said last."""
        ...

    async def stop(self) -> None: ...


class LessonAgent(Protocol):
    """Opens an agent that works through the content server's tools, and keeps it for a chat."""

    def keep(self, client: Client, *, key: str) -> AbstractAsyncContextManager[KeptAgent]: ...


class _LessonSpeaker:
    """One agent kept for a lesson chat, as the live conversations speak to it."""

    def __init__(self, agent: KeptAgent, lesson_id: str) -> None:
        self._agent = agent
        self._lesson_id = lesson_id

    @property
    def stoppable(self) -> bool:
        return True

    async def say(self, said: Said) -> Built:
        reply = await self._agent.say(said.text)
        return Built(self._lesson_id, reply, {}, changed=False)

    async def stop(self) -> None:
        await self._agent.stop()


class LessonChatExecutor:
    """The revision executor of lesson chats."""

    artefact_type = LESSON_CHAT

    def __init__(  # noqa: PLR0913  (the agent, the server it works through, and the chat)
        self,
        agent: Callable[[], LessonAgent],
        server: Callable[[], MCPServer],
        records: ContentRecords,
        live: LiveConversations,
        chat: ChatFeed,
        sessions: Sessions,
    ) -> None:
        self._agent = agent
        self._server = server
        self._records = records
        self._sessions = sessions
        self._live = live
        self._chat = chat

    async def current_artefact(
        self, *, db: AsyncSession, subject_id: str
    ) -> tuple[str | None, JsonObject | None]:
        return None, None

    async def revise(  # noqa: PLR0913  (a turn: what was said, and where)
        self,
        *,
        db: AsyncSession,
        subject_id: str,
        thread_id: str,
        instruction: str,
        highlight: JsonObject | None,
        conversation_summary: str,
        base_version: int | None = None,
    ) -> RevisionExecutionOutcome:
        lesson = await lesson_snapshot(db, self._records, subject_id)
        if lesson is None:
            raise LookupError("lesson_not_found")
        key = await db.scalar(
            select(RevisionThread.agent_key).where(RevisionThread.revision_thread_id == thread_id)
        )
        tap = ThreadTap(self._chat, thread_id)
        said: JsonObject = {"text": instruction, **({"highlight": highlight} if highlight else {})}
        await tap.emit(AgentChatEvent("user_message", said))
        before = await self._made(thread_id, subject_id)
        left_open = frozenset(await self._unsubmitted(thread_id))
        message = lesson_message(lesson.as_json(), instruction, attachments(highlight))
        asking = _EndsWhenAsking(tap, lambda: self._live.stop(thread_id))
        try:
            with in_chat(thread_id, subject_id), chosen_in(thread_id, chosen_bases(highlight)):
                turn = _Turn(thread_id, subject_id, key, left_open)
                built = await self._turn(turn, message, asking)
        except TurnStoppedError:
            if not asking.asked:
                await tap.emit(AgentChatEvent("turn_stopped", {}))
                raise
            built = Built(subject_id, WHICH_VERSION, {}, changed=False)
        except Exception as error:
            await tap.emit(AgentChatEvent("turn_failed", {"error": str(error) or "failed"}))
            raise _translated(error) from error
        made = sorted(await self._made(thread_id, subject_id) - before)
        await _report(tap, built.summary, made)
        return RevisionExecutionOutcome(
            base_version_id=subject_id,
            result_version_id=subject_id,
            session_plan={},
            change_summary=built.summary,
            validation_passed=True,
        )

    async def _turn(self, turn: _Turn, message: str, tap: Tap) -> Built:
        """The message, then, while the agent leaves a draft of this turn unsaved, a nudge.

        A draft that was already open when the message came is not nudged about: an earlier
        turn left it, or the teacher stopped it, and she has not asked for it since.
        """
        thread_id, lesson_id, key = turn.thread_id, turn.lesson_id, turn.key
        built = await self._say(thread_id, lesson_id, key, Said(message), tap)
        for _ in range(NUDGES):
            open_drafts = [d for d in await self._unsubmitted(thread_id) if d not in turn.left_open]
            if not open_drafts:
                break
            nudge = Said(_unsubmitted_note(open_drafts))
            built = await self._say(thread_id, lesson_id, key, nudge, tap)
        return built

    async def _say(
        self, thread_id: str, lesson_id: str, key: str | None, said: Said, tap: Tap
    ) -> Built:
        return await self._live.say(
            thread_id, lambda: self._speaker(lesson_id, key or thread_id), said, tap
        )

    async def _unsubmitted(self, chat_id: str) -> list[str]:
        """The drafts this chat opened that are still open: written, but never saved."""
        async with self._sessions() as db:
            rows = await db.scalars(
                select(ContentDraftRecord.draft_id).where(
                    ContentDraftRecord.made_in == chat_id,
                    ContentDraftRecord.status == DraftStatus.OPEN.value,
                )
            )
            return list(rows)

    async def _made(self, chat_id: str, lesson_id: str) -> set[Made]:
        """Read in a session of its own: the agent saves in others, which this one cannot see."""
        async with self._sessions() as db:
            return await versions_made_in(db, chat_id, lesson_id)

    @asynccontextmanager
    async def _speaker(self, lesson_id: str, key: str) -> AsyncGenerator[Speaker]:
        with as_the_app():
            async with Client(self._server()) as client, AsyncExitStack() as stack:
                kept = await stack.enter_async_context(self._agent().keep(client, key=key))
                yield _LessonSpeaker(kept, lesson_id)


@dataclass(frozen=True)
class _Turn:
    """Where a turn is taken, and the drafts that were open before it."""

    thread_id: str
    lesson_id: str
    key: str | None
    left_open: frozenset[str]


class _EndsWhenAsking:
    """A tap that ends the turn once the teacher is asked which version to change.

    The agent is told to stop after showing the picker, but whether it does is its choice; the
    question is hers to answer, so nothing it does after asking is wanted.
    """

    def __init__(self, tap: Tap, stop: Callable[[], Coroutine[object, object, bool]]) -> None:
        self._tap = tap
        self._stop = stop
        self.asked = False
        self._ending: asyncio.Task[bool] | None = None

    async def emit(self, event: AgentChatEvent) -> None:
        await self._tap.emit(event)
        if event.kind == "view" and event.data.get("tool") == CHOOSE_VERSION and not self.asked:
            self.asked = True
            self._ending = asyncio.create_task(self._stop())


def _unsubmitted_note(draft_ids: list[str]) -> str:
    """What the agent is told when it ends a turn with a draft that was never saved."""
    return (
        f"Nothing is saved yet: {', '.join(draft_ids)} is still open. Finish it, call "
        "check_parts on it as it now stands, then call submit_draft so the teacher can review "
        "it. Do not say it is saved until submit_draft has succeeded. If you meant to leave it, "
        "say why."
    )


def _translated(error: Exception) -> Exception:
    if isinstance(error, WriterStoppedError | TooManyConversationsError):
        return RuntimeError(str(error))
    return error


async def _report(tap: Tap, summary: str, made: list[Made]) -> None:
    """The end of a turn: what the agent said, and each material it made, as it was made."""
    done: JsonObject = {
        "summary": summary,
        "changed": bool(made),
        "made": [{"content_id": content_id, "version": number} for content_id, number in made],
    }
    await tap.emit(AgentChatEvent("turn_done", done))
    newest: dict[str, int] = {}
    for content_id, number in made:
        newest[content_id] = max(number, newest.get(content_id, 0))
    for content_id, number in newest.items():
        shown: JsonObject = {"content_id": content_id, "version": number}
        await tap.emit(AgentChatEvent("view", {"tool": "show_content", "input": shown}))
