"""What an agent has done in its latest run, from the progress channel its tap writes."""

from __future__ import annotations

from calm.json_types import JsonObject
from sqlalchemy.ext.asyncio import AsyncSession

from app.infra import progress

#: The most events of an agent's work one read returns.
MAX_LINES = 300


async def latest_run(
    session: AsyncSession, channel: str, after: int
) -> list[tuple[int, JsonObject]]:
    """The latest run's events past ``after``, at most ``MAX_LINES`` of the newest.

    A run begins at its ``start`` event. Both reads go by index, so a page polling a channel
    with a long history reads only the lines it will show.
    """
    start = await progress.last_of_kind(session, channel, "start")
    if start is None:
        return []
    return await progress.last_settled(session, channel, max(after, start - 1), MAX_LINES)


def data_of(event: JsonObject) -> JsonObject:
    """What a progress event carries: the chat event's data."""
    data = event.get("data")
    return data if isinstance(data, dict) else {}
