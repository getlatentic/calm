"""Live progress from a job's process to whoever is watching, through one MySQL table.

A job runs in a process of its own, so what it reports has to cross processes to reach the
API's websocket. Each event is a row on a channel; a watcher reads the rows written after the
last one it saw. Events are for watching, not keeping: a day later they are deleted.

The id orders a channel's events and tells a watcher what is new, so on one channel an event
must never become visible after one with a higher id. Reports on a channel therefore take
turns: each holds the channel's named lock while its insert takes an id and commits. By the
time any id is visible, every lower id on that channel is too.
"""

from __future__ import annotations

import hashlib
import logging
from collections.abc import Generator
from contextlib import contextmanager
from datetime import datetime, timedelta

from calm.json_types import JsonObject
from sqlalchemy import (
    BigInteger,
    Computed,
    Index,
    String,
    delete,
    func,
    insert,
    literal_column,
    select,
)
from sqlalchemy.engine import Connection
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql.functions import Function

from app.db.base import Base
from app.db.coltypes import JSON, MICROSECOND_DATETIME
from app.db.session import sync_engine
from app.shared.time import utc_now

logger = logging.getLogger(__name__)

#: How long an event is kept for a watcher that connects late.
_KEPT_FOR = timedelta(days=1)
#: How long a report waits for its channel while another report on it commits. A report
#: holds the channel only for one insert, and a job's code waits on its reports, so a report
#: that cannot get its turn this quickly is dropped.
_CHANNEL_WAIT_SECONDS = 2
#: Old events one cleanup statement deletes, so cleanup never holds the table for long.
FORGET_AT_MOST = 1000
#: The SQL that derives ``kind`` from the payload. Migration 0061 keeps its own copy.
_KIND_OF_PAYLOAD = "substr(json_unquote(json_extract(payload, '$.kind')), 1, 64)"


class ProgressEvent(Base):
    """One event reported on one channel."""

    __tablename__ = "progress_events"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True, autoincrement=True)
    channel: Mapped[str] = mapped_column(String(128), index=True)
    payload: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[datetime] = mapped_column(MICROSECOND_DATETIME, default=utc_now, index=True)
    #: The payload's ``kind``. MySQL derives it on read and keeps it only in the index, so a
    #: reader finds a run's start by index and adding the column never copies the table.
    kind: Mapped[str | None] = mapped_column(
        String(64), Computed(_KIND_OF_PAYLOAD, persisted=False)
    )

    __table_args__ = (Index("ix_progress_events_channel_kind", "channel", "kind"),)


def publish(channel: str, event: JsonObject) -> None:
    """Report one event. Best effort: progress is never worth failing the work it reports."""
    try:
        with sync_engine.connect() as connection:
            connection.execution_options(isolation_level="AUTOCOMMIT")
            with _channel_turn(connection, channel):
                connection.execute(
                    insert(ProgressEvent).values(
                        channel=channel, payload=event, created_at=func.utc_timestamp(6)
                    )
                )
    except Exception:  # noqa: BLE001 - a lost progress event must not fail the job
        logger.warning("progress on %s was not recorded", channel, exc_info=True)


@contextmanager
def _channel_turn(connection: Connection, channel: str) -> Generator[None]:
    """Hold the channel's named lock; it is the connection's, so a lost connection frees it.

    A pooled connection lives on after its user, and a rollback does not free a named lock,
    so a connection whose release fails is discarded rather than pooled still holding it.
    """
    lock = channel_lock_name(sync_engine.url.database or "", channel)
    try:
        taken = connection.scalar(select(func.get_lock(lock, _CHANNEL_WAIT_SECONDS)))
        if taken != 1:
            raise TimeoutError(f"progress channel {channel} stayed busy")
        yield
    finally:
        try:
            connection.scalar(select(func.release_lock(lock)))
        except BaseException:
            connection.invalidate()
            raise


def channel_lock_name(database: str, channel: str) -> str:
    """The named lock for a channel in one database.

    Named locks are the server's, shared by every database on it, so the database is part of
    the name. MySQL allows 64 characters; a channel alone may have 128.
    """
    digest = hashlib.blake2b(f"{database}\n{channel}".encode(), digest_size=16).hexdigest()
    return f"progress:{digest}"


async def latest(session: AsyncSession, channel: str) -> int:
    """The id a watcher connecting now starts after: it sees only what comes next."""
    return (
        await session.scalar(
            select(func.coalesce(func.max(ProgressEvent.id), 0)).where(
                ProgressEvent.channel == channel
            )
        )
        or 0
    )


async def after(
    session: AsyncSession, channel: str, seen: int, limit: int
) -> list[tuple[int, JsonObject]]:
    """At most ``limit`` of the channel's events written after ``seen``, oldest first."""
    rows = await session.execute(
        select(ProgressEvent.id, ProgressEvent.payload)
        .where(ProgressEvent.channel == channel, ProgressEvent.id > seen)
        .order_by(ProgressEvent.id)
        .limit(limit)
    )
    return [(event_id, payload) for event_id, payload in rows.tuples()]


async def last_events(
    session: AsyncSession, channel: str, after: int, limit: int
) -> list[tuple[int, JsonObject]]:
    """The newest ``limit`` events on the channel after ``after``, oldest first."""
    rows = await session.execute(
        select(ProgressEvent.id, ProgressEvent.payload)
        .where(ProgressEvent.channel == channel, ProgressEvent.id > after)
        .order_by(ProgressEvent.id.desc())
        .limit(limit)
    )
    return [(event_id, payload) for event_id, payload in reversed(rows.tuples().all())]


async def last_of_kind(session: AsyncSession, channel: str, kind: str) -> int | None:
    """The id of the channel's newest event of ``kind``, if it has one; read from an index."""
    newest: int | None = await session.scalar(
        select(func.max(ProgressEvent.id)).where(
            ProgressEvent.channel == channel, ProgressEvent.kind == kind
        )
    )
    return newest


def _database_now_less(span: timedelta) -> Function[datetime]:
    microseconds = span // timedelta(microseconds=1)
    return func.timestampadd(literal_column("MICROSECOND"), -microseconds, func.utc_timestamp(6))


async def forget_old(session: AsyncSession) -> int:
    """Delete up to ``FORGET_AT_MOST`` events older than a day; how many went.

    Read committed, so the delete locks only the rows it removes and never the gap where new
    events are inserted.
    """
    connection = await session.connection(  # its result is a cursor's, with a row count
        execution_options={"isolation_level": "READ COMMITTED"}
    )
    deleted = await connection.execute(
        delete(ProgressEvent)
        .where(ProgressEvent.created_at < _database_now_less(_KEPT_FOR))
        .with_dialect_options(mysql_limit=FORGET_AT_MOST)
    )
    await session.commit()
    return deleted.rowcount
