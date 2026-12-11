from __future__ import annotations

from datetime import UTC, datetime


def utc_now() -> datetime:
    return datetime.now(UTC)


def as_utc(moment: datetime) -> datetime:
    """MySQL's DATETIME carries no offset, so a stored value reads back naive. Every one is UTC."""
    return moment if moment.tzinfo is not None else moment.replace(tzinfo=UTC)
