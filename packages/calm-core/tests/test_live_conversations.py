"""Open conversations: kept for the next message, closed when idle, crowded out, or at stop."""

from __future__ import annotations

import asyncio
import contextlib
from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

import pytest

from calm.drafts.turn import TurnStoppedError
from calm.engine.live import (
    LiveConversations,
    Opener,
    Speaker,
    TooManyConversationsError,
)
from calm.engine.loop import Built, EngineIncompleteError, Said

pytestmark = pytest.mark.asyncio


class _Chat:
    """A conversation that answers with what it was told, and that can be made to fail."""

    def __init__(self, journal: list[str], name: str, delay: float = 0.0) -> None:
        self.journal = journal
        self.name = name
        self.delay = delay
        self.fail: Exception | None = None
        self.stoppable = True

    async def stop(self) -> None:
        self.journal.append(f"stop {self.name}")

    async def say(self, said: Said) -> Built:
        message, earlier = said.text, said.earlier
        self.journal.append(f"{self.name}: {message}" + (f" (after {earlier})" if earlier else ""))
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


async def test_a_message_continues_the_open_conversation_and_carries_what_came_before() -> None:
    desk, live = _Desk(), LiveConversations()

    one = await live.say("t1", desk.opener("a"), Said("one", "turn 1"))
    two = await live.say("t1", desk.opener("a"), Said("two"))
    await live.close_all()

    assert (one.summary, two.summary) == ("heard one", "heard two")
    assert desk.journal == ["open a", "a: one (after turn 1)", "a: two", "close a"]


async def test_messages_to_one_conversation_are_taken_one_at_a_time_in_order() -> None:
    desk, live = _Desk(delay=0.02), LiveConversations()

    answers = await asyncio.gather(
        *(live.say("t1", desk.opener("a"), Said(f"m{i}")) for i in range(3))
    )
    await live.close_all()

    assert [a.summary for a in answers] == ["heard m0", "heard m1", "heard m2"]
    assert desk.journal[0] == "open a" and len(desk.opened) == 1


async def test_an_idle_conversation_closes_and_the_next_message_opens_another() -> None:
    desk, live = _Desk(), LiveConversations(idle_seconds=0.05)

    await live.say("t1", desk.opener("a"), Said("first"))
    await asyncio.sleep(0.2)
    assert not live.is_open("t1")
    await live.say("t1", desk.opener("b"), Said("first"))
    await live.close_all()

    assert desk.journal == ["open a", "a: first", "close a", "open b", "b: first", "close b"]


async def test_the_oldest_idle_one_makes_room_and_a_working_one_is_not_closed() -> None:
    desk, live = _Desk(), LiveConversations(limit=1)
    await live.say("t1", desk.opener("a"), Said("x"))

    await live.say("t2", desk.opener("b"), Said("y"))
    assert desk.journal == ["open a", "a: x", "close a", "open b", "b: y"]

    slow = _Desk(delay=0.3)
    busy = LiveConversations(limit=1)
    working = asyncio.create_task(busy.say("t1", slow.opener("a"), Said("x")))
    await asyncio.sleep(0.1)
    with pytest.raises(TooManyConversationsError):
        await busy.say("t2", slow.opener("b"), Said("y"))
    await working
    await asyncio.gather(live.close_all(), busy.close_all())


async def test_messages_to_new_conversations_together_never_open_more_than_the_limit() -> None:
    desk, live = _Desk(), LiveConversations(limit=2)
    for name in ("t1", "t2"):
        await live.say(name, desk.opener(name), Said("x"))

    await asyncio.gather(
        *(live.say(f"n{i}", desk.opener(f"n{i}"), Said("y")) for i in range(4)),
        return_exceptions=True,
    )

    opened_and_kept = len([line for line in desk.journal if line.startswith("open ")]) - len(
        [line for line in desk.journal if line.startswith("close ")]
    )
    assert opened_and_kept <= 2
    await live.close_all()


async def test_two_messages_to_one_new_conversation_when_full_open_it_once() -> None:
    desk, live = _Desk(), LiveConversations(limit=1)
    await live.say("old", desk.opener("old"), Said("x"))

    answers = await asyncio.gather(
        live.say("new", desk.opener("new"), Said("a")),
        live.say("new", desk.opener("new"), Said("b")),
    )
    await live.close_all()

    assert [a.summary for a in answers] == ["heard a", "heard b"]
    assert desk.journal.count("open new") == 1


async def test_a_message_that_can_be_retried_leaves_the_conversation_open() -> None:
    desk, live = _Desk(), LiveConversations()
    await live.say("t1", desk.opener("a"), Said("x"))
    desk.opened[0].fail = EngineIncompleteError("left units without a part")

    with pytest.raises(EngineIncompleteError):
        await live.say("t1", desk.opener("a"), Said("again"))
    desk.opened[0].fail = None
    await live.say("t1", desk.opener("a"), Said("once more"))
    await live.close_all()

    assert len(desk.opened) == 1
    assert desk.journal[-2:] == ["a: once more", "close a"]


async def test_a_message_that_breaks_the_conversation_closes_it() -> None:
    desk, live = _Desk(), LiveConversations()
    await live.say("t1", desk.opener("a"), Said("x"))
    desk.opened[0].fail = ConnectionError("the agent went away")

    with pytest.raises(ConnectionError):
        await live.say("t1", desk.opener("a"), Said("again"))
    await asyncio.sleep(0.05)
    assert not live.is_open("t1")
    await live.say("t1", desk.opener("b"), Said("fresh"))
    await live.close_all()

    assert len(desk.opened) == 2


async def test_a_conversation_that_cannot_be_opened_says_why() -> None:
    live = LiveConversations()

    @asynccontextmanager
    async def refuses() -> AsyncIterator[Speaker]:
        raise LookupError("no such content")
        yield  # pragma: no cover

    with pytest.raises(LookupError, match="no such content"):
        await live.say("t1", refuses, Said("x"))
    assert not live.is_open("t1")


async def test_a_message_in_progress_can_be_stopped_and_the_conversation_goes_on() -> None:
    desk, live = _Desk(delay=5.0), LiveConversations()
    working = asyncio.create_task(live.say("t1", desk.opener("a"), Said("slow")))
    await asyncio.sleep(0.1)

    stopped = await live.stop("t1")
    with pytest.raises(TurnStoppedError):
        await working
    desk.opened[0].delay = 0.0
    after = await live.say("t1", desk.opener("a"), Said("again"))
    await live.close_all()

    assert stopped is True and after.summary == "heard again"
    assert desk.journal == ["open a", "a: slow", "stop a", "a: again", "close a"]


async def test_messages_waiting_behind_the_one_stopped_are_dropped() -> None:
    desk, live = _Desk(delay=5.0), LiveConversations()
    first = asyncio.create_task(live.say("t1", desk.opener("a"), Said("first")))
    await asyncio.sleep(0.1)
    second = asyncio.create_task(live.say("t1", desk.opener("a"), Said("second")))
    await asyncio.sleep(0.1)

    await live.stop("t1")

    for waiting in (first, second):
        with pytest.raises(TurnStoppedError):
            await waiting
    await live.close_all()
    assert "a: second" not in desk.journal


async def test_there_is_nothing_to_stop_in_a_conversation_that_is_idle_or_not_open() -> None:
    desk, live = _Desk(), LiveConversations()
    await live.say("t1", desk.opener("a"), Said("x"))

    assert await live.stop("t1") is False
    assert await live.stop("nobody") is False
    await live.close_all()


async def test_a_message_that_cannot_be_stopped_runs_on() -> None:
    desk, live = _Desk(delay=0.3), LiveConversations()
    working = asyncio.create_task(live.say("t1", desk.opener("a"), Said("saving")))
    await asyncio.sleep(0.1)
    desk.opened[0].stoppable = False

    stopped = await live.stop("t1")
    answer = await working
    await live.close_all()

    assert stopped is False and answer.summary == "heard saving"


async def test_a_turn_still_running_at_stop_is_cancelled_after_the_grace() -> None:
    desk, live = _Desk(delay=3600), LiveConversations()
    turn = asyncio.create_task(live.say("t1", desk.opener("a"), Said("one", "turn 1")))
    while not desk.opened:
        await asyncio.sleep(0)

    async with asyncio.timeout(5):
        await live.close_all(grace_seconds=0.05)

    assert desk.journal[-1] == "close a"
    async with asyncio.timeout(5):
        with pytest.raises(RuntimeError, match="stopping"):
            await turn
    assert desk.journal.count("open a") == 1, "no conversation opens once the app is stopping"


async def test_closing_ends_even_when_a_conversation_will_not_finish_closing() -> None:
    hold = asyncio.Event()

    @asynccontextmanager
    async def stubborn() -> AsyncIterator[Speaker]:
        try:
            yield _Chat([], "s", 3600)
        finally:
            await asyncio.shield(hold.wait())

    live = LiveConversations()
    turn = asyncio.create_task(live.say("t1", stubborn, Said("one")))
    await asyncio.sleep(0.01)

    async with asyncio.timeout(5):
        await live.close_all(grace_seconds=0.05)

    hold.set()
    turn.cancel()
    with contextlib.suppress(asyncio.CancelledError, RuntimeError):
        await turn
