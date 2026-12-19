"""A comment that waits for a chat's agent survives the app stopping, and is answered after.

Each test runs on sessions that really commit, each on a connection of its own, as the app's do:
a restart is a second desk over the same database.
"""

from __future__ import annotations

import asyncio
import logging
from collections.abc import Sequence
from datetime import UTC, datetime

import pytest
from calm.json_types import JsonObject
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession, async_sessionmaker

from app.domains.artefact_revision.application import waiting_messages
from app.domains.artefact_revision.application.chat_feed import CUT_OFF, ChatFeed
from app.domains.artefact_revision.application.executor import RevisionExecutionOutcome
from app.domains.artefact_revision.application.service import (
    ArtefactRevisionService,
    RevisionRecord,
)
from app.domains.artefact_revision.application.waiting_messages import (
    Waiting,
    WaitingMessages,
    beginning,
)
from app.domains.artefact_revision.models import ChatWaitingMessage, RevisionThread, RevisionTurn
from app.domains.content.application.errors import ContentError
from app.domains.content_engine.application.comments import MOST_WAITING, Comment, CommentDesk

pytestmark = pytest.mark.asyncio

CONTENT = "C-1"
CHAT = "RVT-wait-1"

Maker = async_sessionmaker[AsyncSession]


class _Agent:
    """Answers a comment as a turn does: it keeps the user message first, then works.

    With ``gate`` the work waits until the test opens it; with ``refuse`` the comment is refused
    before its turn begins.
    """

    def __init__(self, feed: ChatFeed, gate: asyncio.Event | None = None) -> None:
        self.feed = feed
        self.gate = gate
        self.refuse = False
        self.answered: list[str] = []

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
    ) -> RevisionRecord:
        if self.refuse:
            raise ContentError(404, "content_not_found")
        await self.feed.record(CHAT, "user_message", {"text": feedback})
        if self.gate is not None:
            await self.gate.wait()
        await self.feed.record(CHAT, "turn_done", {"summary": "Done."})
        self.answered.append(feedback)
        return RevisionRecord(len(self.answered), feedback, "Done.", None, datetime.now(UTC))


async def _chat(sessions: Maker) -> None:
    async with sessions() as db:
        db.add(
            RevisionThread(
                revision_thread_id=CHAT, artefact_type="engine", subject_id=CONTENT, slot=0
            )
        )
        await db.commit()


def _desk(agent: _Agent, sessions: Maker) -> CommentDesk:
    return CommentDesk(lambda: agent, sessions, WaitingMessages("content", sessions))


async def _kept(sessions: Maker) -> list[str]:
    async with sessions() as db:
        rows = await db.scalars(select(ChatWaitingMessage).order_by(ChatWaitingMessage.id))
        return [row.text for row in rows]


async def _quiet(desk: CommentDesk) -> None:
    for _ in range(300):
        standing = desk.standing(CONTENT, CHAT)
        if not standing["working"] and not standing["waiting"]:
            return
        await asyncio.sleep(0.01)
    raise AssertionError("the desk never went quiet")


async def _until_begun(feed: ChatFeed, text: str) -> None:
    """Wait until the chat keeps the user message that begins ``text``'s turn."""
    deadline = asyncio.get_running_loop().time() + 30
    while asyncio.get_running_loop().time() < deadline:
        if any(e.data == {"text": text} for e in await feed.since(CHAT, 0)):
            return
        await asyncio.sleep(0.01)
    raise AssertionError(f"{text!r} never began")


async def test_comments_waiting_when_the_app_stops_are_answered_in_order_after_it_starts(
    session_factory: Maker,
) -> None:
    await _chat(session_factory)
    feed = ChatFeed(session_factory)
    stuck = _Agent(feed, gate=asyncio.Event())
    first = _desk(stuck, session_factory)
    for text in ("under way", "second", "third"):
        await first.take(CONTENT, Comment(text, {"unit_id": "s1"}, "Ada", 2), CHAT)
    await _until_begun(feed, "under way")

    first.stop_taking()
    await first.close()
    left = await _kept(session_factory)
    ended = await feed.end_cut_off_turns()

    agent = _Agent(feed)
    again = _desk(agent, session_factory)
    resumed = await again.resume()
    await _quiet(again)

    assert left == ["second", "third"]
    assert ended == 1
    assert resumed == 2 and agent.answered == ["second", "third"]
    assert await _kept(session_factory) == []
    kinds = [(e.kind, e.data) for e in await feed.since(CHAT, 0)]
    assert kinds[:2] == [
        ("user_message", {"text": "under way"}),
        ("turn_failed", {"error": CUT_OFF}),
    ]
    assert [k for k, _ in kinds[2:]] == ["user_message", "turn_done"] * 2


async def test_a_resumed_comment_keeps_where_it_pointed_who_sent_it_and_its_version(
    session_factory: Maker,
) -> None:
    waiting = WaitingMessages("content", session_factory)
    taken = Comment("Simpler.", {"unit_id": "s2", "selected_text": "3/4"}, "Ada", 3)
    stuck = CommentDesk(lambda: _Agent(ChatFeed(session_factory)), session_factory, waiting)
    stuck.stop_taking()
    await stuck.take(CONTENT, taken, CHAT)

    [(_, kept)] = await waiting.kept()

    assert (kept.content_id, kept.chat_id) == (CONTENT, CHAT)
    assert Comment(kept.text, kept.highlight, kept.requested_by, kept.base_version) == taken


async def test_a_turn_keeping_its_user_message_ends_its_waiting_comment_in_that_transaction(
    session_factory: Maker,
) -> None:
    await _chat(session_factory)
    feed = ChatFeed(session_factory)
    waiting = WaitingMessages("content", session_factory)
    desk = CommentDesk(lambda: _Agent(feed), session_factory, waiting)
    desk.stop_taking()
    await desk.take(CONTENT, Comment("one", None, None), CHAT)
    await desk.take(CONTENT, Comment("two", None, None), CHAT)
    [(one, _), _two] = await waiting.kept()

    await feed.record(CHAT, "user_message", {"text": "not from the desk"})
    after_other = await _kept(session_factory)
    with beginning(one):
        await feed.record(CHAT, "agent_text", {"text": "not a user message"})
        after_agent_text = await _kept(session_factory)
        await feed.record(CHAT, "user_message", {"text": "one"})

    assert after_other == ["one", "two"] and after_agent_text == ["one", "two"]
    assert await _kept(session_factory) == ["two"]


async def test_a_comment_refused_before_its_turn_begins_is_forgotten(
    session_factory: Maker,
) -> None:
    await _chat(session_factory)
    agent = _Agent(ChatFeed(session_factory))
    agent.refuse = True
    desk = _desk(agent, session_factory)

    await desk.take(CONTENT, Comment("gone", None, None), CHAT)
    await _quiet(desk)
    await desk.close()

    assert desk.standing(CONTENT, CHAT)["error"] == "content_not_found"
    assert await _kept(session_factory) == []


async def test_dropping_a_chats_waiting_comments_forgets_them(session_factory: Maker) -> None:
    await _chat(session_factory)
    desk = _desk(_Agent(ChatFeed(session_factory)), session_factory)
    desk.stop_taking()
    for text in ("a", "b"):
        await desk.take(CONTENT, Comment(text, None, None), CHAT)
    await desk.take(CONTENT, Comment("other chat", None, None), "RVT-other")

    dropped = await desk.drop_waiting(CONTENT, CHAT)

    assert dropped == 2
    assert await _kept(session_factory) == ["other chat"]


async def test_comments_sent_at_once_are_held_to_the_limit_while_they_are_kept(
    session_factory: Maker,
) -> None:
    await _chat(session_factory)
    desk = _desk(_Agent(ChatFeed(session_factory), gate=asyncio.Event()), session_factory)
    desk.stop_taking()

    sent = await asyncio.gather(
        *(desk.take(CONTENT, Comment(f"c{n}", None, None), CHAT) for n in range(MOST_WAITING + 2)),
        return_exceptions=True,
    )

    refused = [each for each in sent if isinstance(each, ContentError)]
    assert len(refused) == 2 and all(each.status_code == 429 for each in refused)
    assert desk.standing(CONTENT, CHAT)["waiting"] == MOST_WAITING
    async with session_factory() as db:
        assert await db.scalar(select(func.count()).select_from(ChatWaitingMessage)) == MOST_WAITING


async def test_each_desk_resumes_only_the_comments_it_took(session_factory: Maker) -> None:
    content = WaitingMessages("content", session_factory)
    lesson = WaitingMessages("lesson", session_factory)
    desk = CommentDesk(lambda: _Agent(ChatFeed(session_factory)), session_factory, lesson)
    desk.stop_taking()
    await desk.take("L-1", Comment("for the lesson", None, None), CHAT)

    assert await content.kept() == []
    assert [kept.text for _, kept in await lesson.kept()] == ["for the lesson"]


class _SlowToKeep(WaitingMessages):
    """Keeps a message only once the test lets it."""

    def __init__(self, sessions: Maker) -> None:
        super().__init__("content", sessions)
        self.let = asyncio.Event()

    async def keep(self, waiting: Waiting) -> int:
        await self.let.wait()
        return await super().keep(waiting)


async def test_a_comment_whose_sender_goes_away_while_it_is_kept_still_waits_its_turn(
    session_factory: Maker,
) -> None:
    kept = _SlowToKeep(session_factory)
    desk = CommentDesk(lambda: _Agent(ChatFeed(session_factory)), session_factory, kept)
    desk.stop_taking()
    sending = asyncio.create_task(desk.take(CONTENT, Comment("sent", None, None), CHAT))
    await asyncio.sleep(0.05)

    sending.cancel()
    kept.let.set()
    for _ in range(100):
        if desk.standing(CONTENT, CHAT)["waiting"]:
            break
        await asyncio.sleep(0.01)

    assert sending.cancelled()
    assert desk.standing(CONTENT, CHAT)["waiting"] == 1
    assert await _kept(session_factory) == ["sent"]


class _NoUserMessage:
    """A built-in kind's executor: its turn keeps no user message in the chat."""

    artefact_type = "note"

    async def revise(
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
        return RevisionExecutionOutcome(subject_id, subject_id, {}, instruction, True)

    async def current_artefact(
        self, *, db: AsyncSession, subject_id: str
    ) -> tuple[str | None, JsonObject | None]:
        return subject_id, {}


async def test_a_turn_that_keeps_no_user_message_ends_its_waiting_message_as_it_is_recorded(
    session_factory: Maker,
) -> None:
    service = ArtefactRevisionService((_NoUserMessage(),))
    waiting_id = await WaitingMessages("content", session_factory).keep(
        Waiting(CONTENT, None, "Shorter.", None, "Ada", None)
    )
    async with session_factory() as db:
        thread = await service.get_or_create_thread(
            db=db, artefact_type="note", subject_id=CONTENT, created_by="Ada"
        )
        with beginning(waiting_id):
            await service.submit_turn(
                db=db, thread_id=thread.revision_thread_id, instruction="Shorter.", highlight=None
            )

    async with session_factory() as db:
        turns = await db.scalar(select(func.count()).select_from(RevisionTurn))
    assert await _kept(session_factory) == []
    assert turns == 1


class _Failing(WaitingMessages):
    """Keeps messages, but cannot forget them."""

    async def forget(self, waiting_ids: Sequence[int]) -> None:
        raise ConnectionError("the database went away")


async def test_comments_that_cannot_be_forgotten_when_dropped_stay_in_their_line(
    session_factory: Maker,
) -> None:
    await _chat(session_factory)
    feed = ChatFeed(session_factory)
    agent = _Agent(feed, gate=asyncio.Event())
    desk = CommentDesk(lambda: agent, session_factory, _Failing("content", session_factory))
    for text in ("under way", "second"):
        await desk.take(CONTENT, Comment(text, None, "Ada"), CHAT)
    await _until_begun(feed, "under way")

    with pytest.raises(ConnectionError):
        await desk.drop_waiting(CONTENT, CHAT)
    standing = desk.standing(CONTENT, CHAT)
    assert agent.gate is not None
    agent.gate.set()
    await _quiet(desk)

    assert standing["waiting"] == 1
    assert agent.answered == ["under way", "second"]


class _Slow(WaitingMessages):
    """Keeps a message only once the test lets it."""

    def __init__(self, sessions: Maker) -> None:
        super().__init__("content", sessions)
        self.keeping = asyncio.Event()
        self.let = asyncio.Event()

    async def keep(self, waiting: Waiting) -> int:
        self.keeping.set()
        await self.let.wait()
        return await super().keep(waiting)


async def test_a_comment_still_being_kept_when_its_chat_is_stopped_is_dropped(
    session_factory: Maker,
) -> None:
    await _chat(session_factory)
    agent = _Agent(ChatFeed(session_factory))
    kept = _Slow(session_factory)
    desk = CommentDesk(lambda: agent, session_factory, kept)

    taking = asyncio.create_task(desk.take(CONTENT, Comment("Shorter.", None, "Ada"), CHAT))
    await asyncio.wait_for(kept.keeping.wait(), timeout=10)
    dropped = await desk.drop_waiting(CONTENT, CHAT)
    kept.let.set()
    await taking
    await _quiet(desk)

    assert dropped == 1
    assert agent.answered == []
    assert await _kept(session_factory) == []


class _SlowFailing(_Slow):
    """Keeps a message once the test lets it, but cannot forget one."""

    async def forget(self, waiting_ids: Sequence[int]) -> None:
        if waiting_ids:
            raise ConnectionError("the database went away")


async def test_a_comment_kept_across_a_drop_that_cannot_be_forgotten_stays_in_its_line(
    session_factory: Maker,
) -> None:
    await _chat(session_factory)
    agent = _Agent(ChatFeed(session_factory))
    kept = _SlowFailing(session_factory)
    desk = CommentDesk(lambda: agent, session_factory, kept)

    taking = asyncio.create_task(desk.take(CONTENT, Comment("Shorter.", None, "Ada"), CHAT))
    await asyncio.wait_for(kept.keeping.wait(), timeout=10)
    await desk.drop_waiting(CONTENT, CHAT)
    kept.let.set()
    place = await taking
    await _quiet(desk)

    assert place == 1
    assert agent.answered == ["Shorter."]


async def test_a_desk_that_stopped_answers_what_it_resumes(session_factory: Maker) -> None:
    await _chat(session_factory)
    await WaitingMessages("content", session_factory).keep(
        Waiting(CONTENT, CHAT, "Shorter.", None, "Ada", None)
    )
    agent = _Agent(ChatFeed(session_factory))
    desk = _desk(agent, session_factory)
    desk.stop_taking()

    await desk.resume()
    await _quiet(desk)

    assert agent.answered == ["Shorter."]


class _Unreachable:
    """Sessions from a database that never answers."""

    async def __aenter__(self) -> AsyncSession:
        await asyncio.Event().wait()
        raise AssertionError("unreachable")

    async def __aexit__(self, *_: object) -> None:
        return None


async def test_each_read_and_write_of_waiting_messages_gives_up_in_time(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    monkeypatch.setattr(waiting_messages, "_DB_SECONDS", 0.05)
    kept = WaitingMessages("content", _Unreachable)  # type: ignore[arg-type]

    with pytest.raises(TimeoutError):
        await kept.keep(Waiting(CONTENT, CHAT, "Shorter.", None, "Ada", None))
    with pytest.raises(TimeoutError):
        await kept.forget([1])
    with pytest.raises(TimeoutError):
        await kept.kept()


class _FailingLater(WaitingMessages):
    """Forgets messages only once the test lets it, and then cannot."""

    def __init__(self, sessions: Maker) -> None:
        super().__init__("content", sessions)
        self.forgetting = asyncio.Event()
        self.let = asyncio.Event()

    async def forget(self, waiting_ids: Sequence[int]) -> None:
        self.forgetting.set()
        await self.let.wait()
        raise ConnectionError("the database went away")


async def test_a_drop_whose_caller_left_logs_that_it_failed(
    session_factory: Maker, caplog: pytest.LogCaptureFixture
) -> None:
    await _chat(session_factory)
    feed = ChatFeed(session_factory)
    agent = _Agent(feed, gate=asyncio.Event())
    kept = _FailingLater(session_factory)
    desk = CommentDesk(lambda: agent, session_factory, kept)
    for text in ("under way", "second"):
        await desk.take(CONTENT, Comment(text, None, "Ada"), CHAT)
    await _until_begun(feed, "under way")

    dropping = asyncio.create_task(desk.drop_waiting(CONTENT, CHAT))
    await asyncio.wait_for(kept.forgetting.wait(), timeout=10)
    dropping.cancel()
    with caplog.at_level(logging.ERROR), pytest.raises(asyncio.CancelledError):
        await dropping
    kept.let.set()
    agent.gate.set()  # type: ignore[union-attr]
    await desk.close()

    assert any("work its caller left failed" in r.getMessage() for r in caplog.records)


async def test_closing_lets_a_message_its_sender_left_finish_being_kept(
    session_factory: Maker,
) -> None:
    await _chat(session_factory)
    kept = _Slow(session_factory)
    desk = CommentDesk(lambda: _Agent(ChatFeed(session_factory)), session_factory, kept)
    taking = asyncio.create_task(desk.take(CONTENT, Comment("Shorter.", None, "Ada"), CHAT))
    await asyncio.wait_for(kept.keeping.wait(), timeout=10)
    taking.cancel()
    desk.stop_taking()

    asyncio.get_running_loop().call_later(0.1, kept.let.set)
    await desk.close()

    assert await _kept(session_factory) == ["Shorter."]


class _KeepsLateForgetsNot(WaitingMessages):
    """Once armed, keeps a message only when the test lets it; the first forget fails."""

    def __init__(self, sessions: Maker) -> None:
        super().__init__("content", sessions)
        self.armed = False
        self.keeping = asyncio.Event()
        self.let = asyncio.Event()
        self.failed = False

    async def keep(self, waiting: Waiting) -> int:
        if self.armed:
            self.keeping.set()
            await self.let.wait()
        return await super().keep(waiting)

    async def forget(self, waiting_ids: Sequence[int]) -> None:
        if waiting_ids and not self.failed:
            self.failed = True
            raise ConnectionError("the database went away")
        await super().forget(waiting_ids)


async def test_a_stop_that_fails_drops_nothing_being_kept(session_factory: Maker) -> None:
    await _chat(session_factory)
    feed = ChatFeed(session_factory)
    gate = asyncio.Event()
    agent = _Agent(feed, gate=gate)
    kept = _KeepsLateForgetsNot(session_factory)
    desk = CommentDesk(lambda: agent, session_factory, kept)
    for text in ("under way", "waiting"):
        await desk.take(CONTENT, Comment(text, None, "Ada"), CHAT)
    await _until_begun(feed, "under way")

    kept.armed = True
    taking = asyncio.create_task(desk.take(CONTENT, Comment("being kept", None, "Ada"), CHAT))
    await asyncio.wait_for(kept.keeping.wait(), timeout=10)
    with pytest.raises(ConnectionError):
        await desk.drop_waiting(CONTENT, CHAT)
    kept.let.set()
    await taking
    gate.set()
    await _quiet(desk)

    assert agent.answered == ["under way", "waiting", "being kept"]


class _FirstForgetWaits(WaitingMessages):
    """The first forget waits until the test lets it, then fails."""

    def __init__(self, sessions: Maker) -> None:
        super().__init__("content", sessions)
        self.forgetting = asyncio.Event()
        self.let = asyncio.Event()
        self.failed = False

    async def forget(self, waiting_ids: Sequence[int]) -> None:
        if waiting_ids and not self.failed:
            self.failed = True
            self.forgetting.set()
            await self.let.wait()
            raise ConnectionError("the database went away")
        await super().forget(waiting_ids)


async def test_a_second_stop_drops_what_a_first_that_failed_put_back(
    session_factory: Maker,
) -> None:
    await _chat(session_factory)
    feed = ChatFeed(session_factory)
    gate = asyncio.Event()
    agent = _Agent(feed, gate=gate)
    kept = _FirstForgetWaits(session_factory)
    desk = CommentDesk(lambda: agent, session_factory, kept)
    for text in ("under way", "waiting"):
        await desk.take(CONTENT, Comment(text, None, "Ada"), CHAT)
    await _until_begun(feed, "under way")

    first = asyncio.create_task(desk.drop_waiting(CONTENT, CHAT))
    await asyncio.wait_for(kept.forgetting.wait(), timeout=10)
    second = asyncio.create_task(desk.drop_waiting(CONTENT, CHAT))
    gate.set()
    kept.let.set()
    with pytest.raises(ConnectionError):
        await first
    assert await second == 1
    await _quiet(desk)

    assert agent.answered == ["under way"]
    assert await _kept(session_factory) == []


class _ForgetWaits(WaitingMessages):
    """Forgets messages only once the test lets it."""

    def __init__(self, sessions: Maker) -> None:
        super().__init__("content", sessions)
        self.forgetting = asyncio.Event()
        self.let = asyncio.Event()

    async def forget(self, waiting_ids: Sequence[int]) -> None:
        if waiting_ids:
            self.forgetting.set()
            await self.let.wait()
        await super().forget(waiting_ids)


async def test_no_comment_begins_during_a_drop_and_one_sent_then_is_answered_after(
    session_factory: Maker,
) -> None:
    await _chat(session_factory)
    feed = ChatFeed(session_factory)
    gate = asyncio.Event()
    agent = _Agent(feed, gate=gate)
    kept = _ForgetWaits(session_factory)
    desk = CommentDesk(lambda: agent, session_factory, kept)
    for text in ("under way", "waiting"):
        await desk.take(CONTENT, Comment(text, None, "Ada"), CHAT)
    await _until_begun(feed, "under way")

    dropping = asyncio.create_task(desk.drop_waiting(CONTENT, CHAT))
    await asyncio.wait_for(kept.forgetting.wait(), timeout=10)
    await desk.take(CONTENT, Comment("sent during the drop", None, "Ada"), CHAT)
    gate.set()
    await asyncio.sleep(0.2)
    begun_during_the_drop = list(agent.answered)
    kept.let.set()
    assert await dropping == 1
    await _quiet(desk)

    assert begun_during_the_drop == ["under way"]
    assert agent.answered == ["under way", "sent during the drop"]


async def test_three_stops_in_a_row_each_end_and_leave_the_chat_working(
    session_factory: Maker,
) -> None:
    await _chat(session_factory)
    feed = ChatFeed(session_factory)
    gate = asyncio.Event()
    agent = _Agent(feed, gate=gate)
    kept = _ForgetWaits(session_factory)
    desk = CommentDesk(lambda: agent, session_factory, kept)
    for text in ("under way", "waiting"):
        await desk.take(CONTENT, Comment(text, None, "Ada"), CHAT)
    await _until_begun(feed, "under way")

    stops = [asyncio.create_task(desk.drop_waiting(CONTENT, CHAT)) for _ in range(3)]
    await asyncio.wait_for(kept.forgetting.wait(), timeout=10)
    kept.let.set()
    gate.set()
    dropped = await asyncio.wait_for(asyncio.gather(*stops), timeout=10)
    await desk.take(CONTENT, Comment("after", None, "Ada"), CHAT)
    await _quiet(desk)

    assert dropped == [1, 0, 0]
    assert agent.answered == ["under way", "after"]
