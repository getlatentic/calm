"""Open conversations: kept for the next message, closed when idle, crowded out, or at stop."""

from __future__ import annotations

import asyncio
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import pytest

from app.domains.content_engine.infrastructure.engine import Built, EngineIncompleteError
from app.domains.content_engine.infrastructure.live import (
    LiveConversations,
    Message,
    Opener,
    Speaker,
    TooManyConversationsError,
)

pytestmark = pytest.mark.asyncio


class _Chat:
    """A conversation that answers with what it was told, and that can be made to fail."""

    remembers = True

    def __init__(self, journal: list[str], name: str, delay: float = 0.0) -> None:
        self.journal = journal
        self.name = name
        self.delay = delay
        self.fail: Exception | None = None

    async def say(self, message: str) -> Built:
        self.journal.append(f"{self.name}: {message}")
        await asyncio.sleep(self.delay)
        if self.fail is not None:
            raise self.fail
        return Built("C-1", f"heard {message}", {})


class _Desk:
    """Opens `_Chat`s and records when each is opened and closed."""

    def __init__(self, delay: float = 0.0) -> None:
        self.journal: list[str] = []
        self.opened: list[_Chat] = []
        self.delay = delay

    def opener(self, name: str) -> Opener:
        @asynccontextmanager
        async def open_() -> AsyncIterator[Speaker]:
            chat = _Chat(self.journal, name, self.delay)
            self.opened.append(chat)
            self.journal.append(f"open {name}")
            try:
                yield chat
            finally:
                self.journal.append(f"close {name}")

        return open_


def _say(first: str, later: str) -> Message:
    return lambda _chat, is_first: first if is_first else later


async def test_a_message_continues_the_open_conversation_and_the_first_one_is_told_so() -> None:
    desk, live = _Desk(), LiveConversations()

    one = await live.say("t1", desk.opener("a"), _say("brief + one", "one"))
    two = await live.say("t1", desk.opener("a"), _say("brief + two", "two"))
    await live.close_all()

    assert (one.summary, two.summary) == ("heard brief + one", "heard two")
    assert desk.journal == ["open a", "a: brief + one", "a: two", "close a"]


async def test_messages_to_one_conversation_are_taken_one_at_a_time_in_order() -> None:
    desk, live = _Desk(delay=0.02), LiveConversations()

    answers = await asyncio.gather(
        *(live.say("t1", desk.opener("a"), _say(f"m{i}", f"m{i}")) for i in range(3))
    )
    await live.close_all()

    assert [a.summary for a in answers] == ["heard m0", "heard m1", "heard m2"]
    assert desk.journal[0] == "open a" and len(desk.opened) == 1


async def test_an_idle_conversation_closes_and_the_next_message_opens_another() -> None:
    desk, live = _Desk(), LiveConversations(idle_seconds=0.05)

    await live.say("t1", desk.opener("a"), _say("first", "again"))
    await asyncio.sleep(0.2)
    assert not live.is_open("t1")
    await live.say("t1", desk.opener("b"), _say("first", "again"))
    await live.close_all()

    assert desk.journal == ["open a", "a: first", "close a", "open b", "b: first", "close b"]


async def test_the_oldest_idle_one_makes_room_and_a_working_one_is_not_closed() -> None:
    desk, live = _Desk(), LiveConversations(limit=1)
    await live.say("t1", desk.opener("a"), _say("x", "x"))

    await live.say("t2", desk.opener("b"), _say("y", "y"))
    assert desk.journal == ["open a", "a: x", "close a", "open b", "b: y"]

    slow = _Desk(delay=0.3)
    busy = LiveConversations(limit=1)
    working = asyncio.create_task(busy.say("t1", slow.opener("a"), _say("x", "x")))
    await asyncio.sleep(0.1)
    with pytest.raises(TooManyConversationsError):
        await busy.say("t2", slow.opener("b"), _say("y", "y"))
    await working
    await asyncio.gather(live.close_all(), busy.close_all())


async def test_a_message_that_can_be_retried_leaves_the_conversation_open() -> None:
    desk, live = _Desk(), LiveConversations()
    await live.say("t1", desk.opener("a"), _say("x", "x"))
    desk.opened[0].fail = EngineIncompleteError("left units without a part")

    with pytest.raises(EngineIncompleteError):
        await live.say("t1", desk.opener("a"), _say("x", "again"))
    desk.opened[0].fail = None
    await live.say("t1", desk.opener("a"), _say("x", "once more"))
    await live.close_all()

    assert len(desk.opened) == 1
    assert desk.journal[-2:] == ["a: once more", "close a"]


async def test_a_message_that_breaks_the_conversation_closes_it() -> None:
    desk, live = _Desk(), LiveConversations()
    await live.say("t1", desk.opener("a"), _say("x", "x"))
    desk.opened[0].fail = ConnectionError("the agent went away")

    with pytest.raises(ConnectionError):
        await live.say("t1", desk.opener("a"), _say("x", "again"))
    await asyncio.sleep(0.05)
    assert not live.is_open("t1")
    await live.say("t1", desk.opener("b"), _say("fresh", "fresh"))
    await live.close_all()

    assert len(desk.opened) == 2


async def test_a_conversation_that_cannot_be_opened_says_why() -> None:
    live = LiveConversations()

    @asynccontextmanager
    async def refuses() -> AsyncIterator[Speaker]:
        raise LookupError("no such content")
        yield  # pragma: no cover

    with pytest.raises(LookupError, match="no such content"):
        await live.say("t1", refuses, _say("x", "x"))
    assert not live.is_open("t1")
