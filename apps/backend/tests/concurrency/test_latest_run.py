"""A page polling an agent's progress reads only its latest run, on the real database."""

from __future__ import annotations

from datetime import timedelta

import pytest
from sqlalchemy import update

from app.domains.content_engine.infrastructure.progress_lines import MAX_LINES, latest_run
from app.infra import progress
from app.infra.progress import ProgressEvent
from app.shared.time import utc_now

pytestmark = pytest.mark.asyncio

_CHANNEL = "lesson-draft:x"


@pytest.fixture(autouse=True)
def _settled_at_once(monkeypatch) -> None:
    monkeypatch.setattr(progress, "_SETTLE", timedelta(0))


def _report(kind: str, text: str = "") -> None:
    progress.publish(_CHANNEL, {"kind": kind, "data": {"text": text}})


async def _read(session_factory, after: int = 0) -> list[str]:
    async with session_factory() as session:
        lines = await latest_run(session, _CHANNEL, after)
    return [str(event["data"]["text"]) for _event_id, event in lines]


async def _ids(session_factory, after: int = 0) -> list[int]:
    async with session_factory() as session:
        return [event_id for event_id, _event in await latest_run(session, _CHANNEL, after)]


async def test_only_the_latest_run_is_read(session_factory) -> None:
    _report("start", "first")
    _report("tool", "old part")
    _report("start", "second")
    _report("agent_text", "reading")
    progress.publish("lesson-draft:other", {"kind": "start", "data": {"text": "elsewhere"}})

    assert await _read(session_factory) == ["second", "reading"]


async def test_a_page_reads_on_from_the_last_line_it_has(session_factory) -> None:
    _report("start", "started")
    _report("tool", "a")
    _report("tool", "b")
    first, second, third = await _ids(session_factory)

    assert await _read(session_factory, after=second) == ["b"]
    assert await _read(session_factory, after=third) == []
    assert first < second


async def test_events_with_no_run_started_are_not_read(session_factory) -> None:
    _report("tool", "stale")

    assert await _read(session_factory) == []


async def test_a_long_run_returns_its_latest_lines(session_factory) -> None:
    _report("start", "started")
    for n in range(MAX_LINES + 20):
        _report("tool", str(n))

    lines = await _read(session_factory)

    assert len(lines) == MAX_LINES
    assert lines[-1] == str(MAX_LINES + 19)


async def test_a_kind_longer_than_the_column_still_reports(session_factory) -> None:
    progress.publish(_CHANNEL, {"kind": "k" * 200, "data": {}})

    async with session_factory() as session:
        assert len(await progress.after(session, _CHANNEL, 0, 10)) == 1


async def _age(session_factory, by: timedelta) -> None:
    async with session_factory() as session:
        await session.execute(
            update(ProgressEvent)
            .where(ProgressEvent.channel == _CHANNEL)
            .values(created_at=utc_now() - by)
        )
        await session.commit()


async def test_a_line_still_settling_is_read_on_the_next_poll(session_factory, monkeypatch) -> None:
    monkeypatch.setattr(progress, "_SETTLE", timedelta(hours=1))
    _report("start", "started")
    await _age(session_factory, timedelta(hours=2))
    _report("tool", "just written")

    assert await _read(session_factory) == ["started"]

    await _age(session_factory, timedelta(hours=2))
    assert await _read(session_factory) == ["started", "just written"]
