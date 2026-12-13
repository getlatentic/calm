"""Messages waiting for a chat's agent, kept so that a restart does not lose them.

A desk keeps each message it takes until the message's turn begins. A turn begins when its chat
keeps the turn's user message, and the waiting row is deleted in that same transaction: a message
is either still waiting or in its chat's transcript, never both and never neither. A kind whose
turns keep no user message deletes the row in the transaction that records the turn. As it
starts, a desk resumes what it kept, in the order it took it.

One process serves each desk: two over one database would both resume its messages.
"""

from __future__ import annotations

import asyncio
from collections.abc import Callable, Generator, Sequence
from contextlib import AbstractAsyncContextManager, contextmanager
from contextvars import ContextVar
from dataclasses import dataclass

from calm.json_types import JsonObject
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.models.waiting_message import ChatWaitingMessage
from app.shared.time import utc_now

Sessions = Callable[[], AbstractAsyncContextManager[AsyncSession]]

#: Each read or write of the waiting messages; Stop waits on one before it stops the turn.
_DB_SECONDS = 10.0

#: The waiting message whose turn is running in this context, if a desk began one.
_BEGINNING: ContextVar[int | None] = ContextVar("waiting_message_beginning", default=None)


@dataclass(frozen=True)
class Waiting:
    content_id: str
    chat_id: str | None
    text: str
    highlight: JsonObject | None
    requested_by: str | None
    base_version: int | None


@contextmanager
def beginning(waiting_id: int) -> Generator[None]:
    """While the block runs, the user message its chat keeps begins this waiting message."""
    token = _BEGINNING.set(waiting_id)
    try:
        yield
    finally:
        _BEGINNING.reset(token)


async def end_waiting(db: AsyncSession) -> None:
    """Delete, in the caller's transaction, the waiting message whose turn is beginning."""
    waiting_id = _BEGINNING.get()
    if waiting_id is not None:
        await db.execute(delete(ChatWaitingMessage).where(ChatWaitingMessage.id == waiting_id))


class WaitingMessages:
    """The messages one desk keeps, under its name."""

    def __init__(self, desk: str, sessions: Sessions) -> None:
        self._desk = desk
        self._sessions = sessions

    async def keep(self, waiting: Waiting) -> int:
        """Keep a message the desk took; its number, which orders the desk's messages."""
        row = ChatWaitingMessage(
            desk=self._desk,
            content_id=waiting.content_id,
            chat_id=waiting.chat_id,
            text=waiting.text,
            highlight=waiting.highlight,
            requested_by=waiting.requested_by,
            base_version=waiting.base_version,
            created_at=utc_now(),
        )
        async with asyncio.timeout(_DB_SECONDS), self._sessions() as db:
            db.add(row)
            await db.commit()
            return row.id

    async def forget(self, waiting_ids: Sequence[int]) -> None:
        if not waiting_ids:
            return
        async with asyncio.timeout(_DB_SECONDS), self._sessions() as db:
            await db.execute(
                delete(ChatWaitingMessage).where(ChatWaitingMessage.id.in_(waiting_ids))
            )
            await db.commit()

    async def kept(self) -> list[tuple[int, Waiting]]:
        """Every message the desk keeps, in the order it took them."""
        async with asyncio.timeout(_DB_SECONDS), self._sessions() as db:
            rows = await db.scalars(
                select(ChatWaitingMessage)
                .where(ChatWaitingMessage.desk == self._desk)
                .order_by(ChatWaitingMessage.id.asc())
            )
            return [(row.id, _waiting(row)) for row in rows]


def _waiting(row: ChatWaitingMessage) -> Waiting:
    return Waiting(
        content_id=row.content_id,
        chat_id=row.chat_id,
        text=row.text,
        highlight=row.highlight,
        requested_by=row.requested_by,
        base_version=row.base_version,
    )
