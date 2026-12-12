"""Live progress from a job's process to whoever is watching, through one MySQL table.

A job runs in a process of its own, so what it reports has to cross processes to reach the
API's websocket. Each event is a row on a channel; a watcher reads the rows written after the
last one it saw. The id is auto-incremented, so it orders events exactly and tells a watcher
what is new. Events are for watching, not keeping: a day later they are deleted.

Times here are MySQL's own (``UTC_TIMESTAMP``), so the hosts' clocks never disagree about
when an event was written.
"""

from __future__ import annotations

import logging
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
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import Mapped, mapped_column
from sqlalchemy.sql.elements import ColumnElement
from sqlalchemy.sql.functions import Function

from app.db.base import Base
from app.db.coltypes import JSON, MICROSECOND_DATETIME
from app.db.session import sync_engine
from app.shared.time import utc_now

logger = logging.getLogger(__name__)

#: How long an event is kept for a watcher that connects late.
_KEPT_FOR = timedelta(days=1)
#: Far longer than MySQL takes to commit a one-row insert that commits as it runs.
_SETTLE = timedelta(seconds=1)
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
    """Report one event. Best effort: progress is never worth failing the work it reports.

    The insert commits as it runs, so no pause in this process can come between the event
    taking its id and the event being visible.
    """
    try:
        with sync_engine.connect() as connection:
            connection.execution_options(isolation_level="AUTOCOMMIT")
            connection.execute(
                insert(ProgressEvent).values(
                    channel=channel, payload=event, created_at=func.utc_timestamp(6)
                )
            )
    except Exception:  # noqa: BLE001 - a lost progress event must not fail the job
        logger.warning("progress on %s was not recorded", channel, exc_info=True)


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
    """At most ``limit`` of the channel's settled events written after ``seen``, oldest first.

    Two jobs reporting at once can commit out of id order, so an event is read only once it
    is a moment old: by then any event with a lower id has committed too, and none is skipped.
    """
    rows = await session.execute(
        select(ProgressEvent.id, ProgressEvent.payload)
        .where(ProgressEvent.channel == channel, ProgressEvent.id > seen, _settled())
        .order_by(ProgressEvent.id)
        .limit(limit)
    )
    return [(event_id, payload) for event_id, payload in rows.tuples()]


async def last_settled(
    session: AsyncSession, channel: str, after: int, limit: int
) -> list[tuple[int, JsonObject]]:
    """The newest ``limit`` settled events on the channel after ``after``, oldest first."""
    rows = await session.execute(
        select(ProgressEvent.id, ProgressEvent.payload)
        .where(ProgressEvent.channel == channel, ProgressEvent.id > after, _settled())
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


def _settled() -> ColumnElement[bool]:
    return ProgressEvent.created_at <= _database_now_less(_SETTLE)


def _database_now_less(span: timedelta) -> Function[datetime]:
    microseconds = span // timedelta(microseconds=1)
    return func.timestampadd(literal_column("MICROSECOND"), -microseconds, func.utc_timestamp(6))


async def forget_old(session: AsyncSession) -> int:
    """Delete up to ``FORGET_AT_MOST`` events older than a day; how many went."""
    connection = await session.connection()  # its result is a cursor's, with a row count
    deleted = await connection.execute(
        delete(ProgressEvent)
        .where(ProgressEvent.created_at < _database_now_less(_KEPT_FOR))
        .with_dialect_options(mysql_limit=FORGET_AT_MOST)
    )
    await session.commit()
    return deleted.rowcount
