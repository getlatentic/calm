"""Comments on content, answered in the background by the agent that wrote it.

A comment goes to the content's revision thread, which keeps one agent open between turns, so
the agent continues from the comment before. An agent's turn takes minutes, so the comment is
taken at once and worked on after: the desk says whether it is working, how many comments wait,
and what failed. Comments in one chat run one at a time, in the order they came; chats on the
same content take turns where the work is done.

Each comment the desk takes is kept until its turn begins, so one that waits when the app stops
is answered after it starts again.
"""

from __future__ import annotations

import asyncio
import logging
from collections import deque
from collections.abc import Callable, Coroutine
from contextlib import AbstractAsyncContextManager
from dataclasses import dataclass, field
from typing import Protocol, TypeVar

from calm.drafts.turn import TurnStoppedError
from calm.json_types import JsonObject
from fastapi import status
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.service import ChatRecord, RevisionRecord
from app.domains.artefact_revision.application.waiting_messages import (
    Waiting,
    WaitingMessages,
    beginning,
)
from app.domains.content.application.errors import ContentError

Sessions = Callable[[], AbstractAsyncContextManager[AsyncSession]]

_log = logging.getLogger(__name__)

_T = TypeVar("_T")


class Reviser(Protocol):
    """What the desk needs of the content service: to revise content from a comment."""

    async def revise(
        self,
        db: AsyncSession,
        *,
        content_id: str,
        feedback: str,
        requested_by: str | None,
        highlight: JsonObject | None = None,
        chat_id: str | None = None,
        base_version: int | None = None,
    ) -> RevisionRecord: ...


@dataclass(frozen=True)
class Comment:
    text: str
    highlight: JsonObject | None
    requested_by: str | None
    #: The version of the content to change; without it the version rule picks.
    base_version: int | None = None


@dataclass(frozen=True)
class _Taken:
    """A comment the desk took, under the number it is kept by."""

    waiting_id: int
    comment: Comment


@dataclass
class _Standing:
    """What one chat's comments are doing."""

    #: In the order they are kept in, which is the order they were taken.
    waiting: deque[_Taken] = field(default_factory=deque)
    #: Comments taken that are still being kept; they count towards ``MOST_WAITING``.
    keeping: int = 0
    #: How many times the chat's waiting comments were dropped; one kept across a drop that
    #: succeeds is dropped.
    drops: int = 0
    #: Each drop by its number, while a comment is being kept, which waits to see if it succeeds.
    drop_runs: dict[int, asyncio.Task[int]] = field(default_factory=dict)
    #: The drop under way, if any; the next waits for it, to drop again what a failed one put
    #: back, and no comment begins until the last ends.
    dropping: asyncio.Task[int] | None = None
    working: bool = False
    error: str | None = None
    worker: asyncio.Task[None] | None = None


#: How long, as the app stops, a worker is given to record its turn, and then, cancelled, to
#: end; closing takes at most twice this.
CLOSE_SECONDS = 2.0

#: The most comments one chat has waiting; more are refused until the agent has answered some.
MOST_WAITING = 5


def _key(content_id: str, chat_id: str | None) -> str:
    return f"{content_id}|{chat_id or ''}"


async def _none() -> int:
    return 0


def _log_failure(task: asyncio.Task[object]) -> None:
    if not task.cancelled() and (failure := task.exception()) is not None:
        _log.error("waiting comments: work its caller left failed", exc_info=failure)


def desk_chat(chat: ChatRecord) -> str | None:
    """The desk names the content's own chat by leaving the chat out."""
    return None if chat.slot == 0 else chat.chat_id


def _waiting(content_id: str, chat_id: str | None, comment: Comment) -> Waiting:
    return Waiting(
        content_id=content_id,
        chat_id=chat_id,
        text=comment.text,
        highlight=comment.highlight,
        requested_by=comment.requested_by,
        base_version=comment.base_version,
    )


class CommentDesk:
    def __init__(
        self, content: Callable[[], Reviser], sessions: Sessions, kept: WaitingMessages
    ) -> None:
        self._content = content
        self._sessions = sessions
        self._kept = kept
        self._standing: dict[str, _Standing] = {}
        self._stopping = False
        #: Shielded work its caller may leave; held so it runs to the end.
        self._shielded: set[asyncio.Task[object]] = set()

    async def take(self, content_id: str, comment: Comment, chat_id: str | None = None) -> int:
        """Keep a comment to work on, and say how many are waiting, this one included.

        A chat with ``MOST_WAITING`` comments waiting takes no more: each is a turn of the agent.
        """
        standing = self._standing.setdefault(_key(content_id, chat_id), _Standing())
        if len(standing.waiting) + standing.keeping >= MOST_WAITING:
            raise ContentError(
                status.HTTP_429_TOO_MANY_REQUESTS,
                "Messages are waiting for the agent. Wait for it to answer before sending more.",
            )
        standing.keeping += 1
        # Shielded: a caller that goes away mid-way leaves the comment kept and in its line.
        return await self._shield(
            self._keep(content_id, chat_id, standing, comment, standing.drops)
        )

    async def resume(self) -> int:
        """Work on the comments kept when the app last stopped; how many.

        Call it as the app starts, once it can serve the agents' turns.
        """
        self._stopping = False
        kept = await self._kept.kept()
        for waiting_id, waiting in kept:
            comment = Comment(
                waiting.text, waiting.highlight, waiting.requested_by, waiting.base_version
            )
            standing = self._standing.setdefault(
                _key(waiting.content_id, waiting.chat_id), _Standing()
            )
            self._queue(waiting.content_id, waiting.chat_id, standing, _Taken(waiting_id, comment))
        return len(kept)

    def drop_waiting(
        self, content_id: str, chat_id: str | None = None
    ) -> Coroutine[object, object, int]:
        """Drop the comments in a chat that have not begun; await it for how many there were.

        From the call on, no comment in the chat begins until the drop ends, so its turn under
        way can be stopped at once. One still being kept is dropped once it is. If they cannot be
        forgotten, they stay in their line, so a restart never answers a comment the teacher
        dropped.
        """
        found = self._standing.get(_key(content_id, chat_id))
        if found is None:
            return _none()
        found.drops += 1
        still_keeping = found.keeping
        drop = self._drop(content_id, chat_id, found, found.dropping)
        run = found.dropping = self._hold(asyncio.create_task(drop))
        if still_keeping:
            found.drop_runs[found.drops] = run
        return self._dropped(run, still_keeping)

    async def _dropped(self, run: asyncio.Task[int], still_keeping: int) -> int:
        # Shielded: a caller that goes away mid-way cannot part the line from what is kept.
        return await self._shielded_wait(run) + still_keeping

    async def _drop(
        self,
        content_id: str,
        chat_id: str | None,
        found: _Standing,
        earlier: asyncio.Task[int] | None,
    ) -> int:
        """Forget what waits once the drop before has ended, so what a failed one put back goes."""
        try:
            if earlier is not None:
                await asyncio.wait([earlier])
            dropped = list(found.waiting)
            found.waiting.clear()
            await self._forget_dropped(content_id, chat_id, found, dropped)
            return len(dropped)
        finally:
            if found.dropping is asyncio.current_task():
                found.dropping = None
                self._serve(content_id, chat_id, found)

    def standing(self, content_id: str, chat_id: str | None = None) -> JsonObject:
        """Whether the agent is working on a comment, how many wait, and the last failure."""
        found = self._standing.get(_key(content_id, chat_id))
        if found is None:
            return {"working": False, "waiting": 0, "error": None}
        return {"working": found.working, "waiting": len(found.waiting), "error": found.error}

    def stop_taking(self) -> None:
        """Begin no comment that waits; the ones under way go on. For the app stopping."""
        self._stopping = True

    async def close(self) -> None:
        """Let each worker record the turn it has, and each keep or drop end, then cancel the rest.

        A comment not yet begun stays kept, to be resumed when the app starts again.
        """
        workers = [s.worker for s in self._standing.values() if s.worker is not None]
        if not workers and not self._shielded:
            return
        _done, running = await asyncio.wait([*workers, *self._shielded], timeout=CLOSE_SECONDS)
        for worker in running:
            worker.cancel()
        if running:
            await asyncio.wait(running, timeout=CLOSE_SECONDS)

    async def _forget_dropped(
        self, content_id: str, chat_id: str | None, standing: _Standing, dropped: list[_Taken]
    ) -> None:
        try:
            await self._kept.forget([taken.waiting_id for taken in dropped])
        except Exception:
            for taken in dropped:
                self._queue(content_id, chat_id, standing, taken)
            raise

    async def _keep(
        self,
        content_id: str,
        chat_id: str | None,
        standing: _Standing,
        comment: Comment,
        drops: int,
    ) -> int:
        try:
            waiting_id = await self._kept.keep(_waiting(content_id, chat_id, comment))
        finally:
            standing.keeping -= 1
        taken = _Taken(waiting_id, comment)
        if await self._dropped_since(standing, drops):
            await self._forget_late(content_id, chat_id, standing, taken)
        else:
            self._queue(content_id, chat_id, standing, taken)
        return len(standing.waiting) + (1 if standing.working else 0)

    @staticmethod
    async def _dropped_since(standing: _Standing, drops: int) -> bool:
        """Whether a drop begun after the ``drops``-th succeeded; a failed one left the line be."""
        runs = [run for number, run in standing.drop_runs.items() if number > drops]
        if standing.keeping == 0:
            standing.drop_runs.clear()
        ended = await asyncio.gather(*map(asyncio.shield, runs), return_exceptions=True)
        return any(not isinstance(result, BaseException) for result in ended)

    async def _forget_late(
        self, content_id: str, chat_id: str | None, standing: _Standing, taken: _Taken
    ) -> None:
        """Drop a comment kept across a drop; one that cannot be forgotten is answered.

        Its sender is told it was taken either way, so no one sends it again.
        """
        try:
            await self._forget_dropped(content_id, chat_id, standing, [taken])
        except Exception:  # noqa: BLE001  (back in its line, it is answered as sent)
            _log.exception("could not drop waiting comment %s", taken.waiting_id)

    async def _shield(self, work: Coroutine[object, object, _T]) -> _T:
        """Run ``work`` to the end even if the caller goes away, holding it until it ends.

        A caller that went away hears no failure, so the work logs its own.
        """
        return await self._shielded_wait(self._hold(asyncio.create_task(work)))

    def _hold(self, task: asyncio.Task[_T]) -> asyncio.Task[_T]:
        self._shielded.add(task)
        task.add_done_callback(self._shielded.discard)
        return task

    @staticmethod
    async def _shielded_wait(task: asyncio.Task[_T]) -> _T:
        try:
            return await asyncio.shield(task)
        except asyncio.CancelledError:
            task.add_done_callback(_log_failure)
            raise

    def _queue(
        self, content_id: str, chat_id: str | None, standing: _Standing, taken: _Taken
    ) -> None:
        """Put a kept comment in its place in the chat's line, and see that a worker serves it.

        Two comments kept at once may finish being kept out of order; the line follows the order
        they are kept in, which a restart resumes them in.
        """
        standing.waiting.append(taken)
        if len(standing.waiting) > 1 and standing.waiting[-2].waiting_id > taken.waiting_id:
            standing.waiting = deque(sorted(standing.waiting, key=lambda each: each.waiting_id))
        self._serve(content_id, chat_id, standing)

    def _serve(self, content_id: str, chat_id: str | None, standing: _Standing) -> None:
        if standing.waiting and (standing.worker is None or standing.worker.done()):
            standing.worker = asyncio.create_task(self._work(content_id, chat_id, standing))

    async def _work(self, content_id: str, chat_id: str | None, standing: _Standing) -> None:
        while standing.waiting and standing.dropping is None and not self._stopping:
            taken = standing.waiting.popleft()
            standing.working = True
            try:
                standing.error = await self._answer(content_id, chat_id, taken)
            finally:
                standing.working = False

    async def _answer(self, content_id: str, chat_id: str | None, taken: _Taken) -> str | None:
        """Run the comment's turn, then forget it; the failure the teacher is to read, if any.

        A turn cancelled as the app stops is not forgotten: if it did not begin, it is resumed. A
        kind whose turn keeps no user message begins it only as the turn is recorded, and saves
        nothing before, so one cut off is answered again.
        """
        comment = taken.comment
        try:
            with beginning(taken.waiting_id):
                async with self._sessions() as db:
                    await self._content().revise(
                        db,
                        content_id=content_id,
                        feedback=comment.text,
                        requested_by=comment.requested_by,
                        highlight=comment.highlight,
                        chat_id=chat_id,
                        base_version=comment.base_version,
                    )
            error = None
        except TurnStoppedError:
            error = None
        except ContentError as failed:
            error = failed.detail
        except Exception as failed:  # noqa: BLE001  (the agent's failure is the teacher's to read)
            error = str(failed) or type(failed).__name__
        await self._forget(taken.waiting_id)
        return error

    async def _forget(self, waiting_id: int) -> None:
        """Forget a comment whose turn ended; one left kept is answered again after a restart."""
        try:
            await self._kept.forget([waiting_id])
        except Exception:  # noqa: BLE001  (the comments after it still get their turns)
            _log.exception("could not forget waiting comment %s", waiting_id)
