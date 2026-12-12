"""A chat about a lesson: its agent makes and changes materials, and the chat shows what changed."""

from __future__ import annotations

import json
import uuid
from collections.abc import AsyncIterator, Awaitable, Callable
from contextlib import asynccontextmanager

import pytest
from calm.engine.live import LiveConversations
from calm.engine.loop import tool_json
from calm.engine.tools import text_of
from calm.json_types import JsonObject
from calm.specification.types import ArtefactReviewStatus
from httpx import AsyncClient
from mcp import Client
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefact_revision.application.chat_feed import ChatFeed
from app.domains.artefact_revision.application.service import ChatRecord
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.content.api import lesson_chat_routes
from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.content_engine.application.comments import Comment
from app.domains.content_engine.application.turn_follow_up import LIMITS, Reason
from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent
from app.domains.content_engine.infrastructure.lesson_chat import (
    ATTACHED,
    KeptAgent,
    versions_made_in,
)
from app.domains.content_engine.infrastructure.lesson_chat_activity import chat_activity
from app.domains.content_engine.infrastructure.lesson_snapshot import lesson_snapshot
from tests.chat_support import feed_over
from tests.content_engine_support import PLAN, TYPE, part, seed_lesson
from tests.lesson_chat_support import (
    LESSON,
    PLAN_ID,
    lesson_executor,
    say_in,
    seed_period,
    start_chat,
)
from tests.test_content_engine_http import http  # noqa: F401

pytestmark = pytest.mark.asyncio

#: What a model does in answering one message: calls tools through the client, then says so.
Step = Callable[[Client, str], Awaitable[str]]


NUDGES = LIMITS[Reason.OPEN_DRAFT]


def _units(draft: JsonObject) -> list[JsonObject]:
    """The units start_draft returned, each an object."""
    units = draft["units"]
    return [unit for unit in units if isinstance(unit, dict)] if isinstance(units, list) else []


class _Agent:
    """Stands in for the model: each message runs the next step, which calls the tools."""

    def __init__(self, *steps: Step) -> None:
        self._steps = list(steps)
        self.messages: list[str] = []

    def then(self, step: Step) -> None:
        """A step for a later message, when what it needs is known."""
        self._steps.append(step)

    @asynccontextmanager
    async def keep(self, client: Client, *, key: str) -> AsyncIterator[KeptAgent]:
        yield _Kept(client, self)


class _Kept:
    def __init__(self, client: Client, owner: _Agent) -> None:
        self._client = client
        self._owner = owner

    async def say(self, text: str) -> str:
        self._owner.messages.append(text)
        return await self._owner._steps.pop(0)(self._client, text)

    async def stop(self) -> None:
        return None


async def _make(client: Client, _: str) -> str:
    draft = await tool_json(client, "start_draft", {"type": TYPE, "plan_version_id": PLAN})
    for unit in _units(draft):
        arguments: JsonObject = {
            "draft_id": draft["draft_id"],
            "unit_id": unit["unit_id"],
            "part": part("First"),
        }
        await tool_json(client, "add_part", arguments)
    await tool_json(client, "submit_draft", {"draft_id": draft["draft_id"]})
    return "Made worked examples."


def _change(content_id: str, title: str, **base: int) -> Step:
    async def step(client: Client, _: str) -> str:
        opening: JsonObject = {
            "type": TYPE,
            "plan_version_id": PLAN,
            "content_id": content_id,
            **base,
        }
        started = await client.call_tool("start_draft", opening)
        if started.is_error:
            return text_of(started)
        draft = json.loads(text_of(started))
        arguments: JsonObject = {
            "draft_id": draft["draft_id"],
            "unit_id": "s2",
            "part": part(title),
        }
        await tool_json(client, "revise_part", arguments)
        await tool_json(client, "submit_draft", {"draft_id": draft["draft_id"]})
        return f"Changed it to {title}."

    return step


async def _approve(db: AsyncSession, content_id: str) -> None:
    artefact = await db.scalar(select(Artefact).where(Artefact.artefact_id == content_id))
    assert artefact is not None
    artefact.review_status = ArtefactReviewStatus.APPROVED
    await db.flush()


async def _made_content_id(feed: ChatFeed, chat: ChatRecord) -> str:
    done = [e for e in await feed.since(chat.chat_id, 0) if e.kind == "turn_done"][0]
    made = done.data["made"]
    assert isinstance(made, list) and isinstance(made[0], dict)
    return str(made[0]["content_id"])


async def test_the_agent_is_told_the_lesson_and_what_it_makes_is_shown_in_the_chat(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)
    agent, feed, live = _Agent(_make), feed_over(db), LiveConversations()
    executor = lesson_executor(db, agent, feed, live)
    chat = await start_chat(db, executor)

    await say_in(executor, db, chat, "Make worked examples.")
    await live.close_all()

    events = await feed.since(chat.chat_id, 0)
    assert [e.kind for e in events] == ["user_message", "turn_done", "view"]
    content_id = await _made_content_id(feed, chat)
    assert events[1].data == {
        "summary": "Made worked examples.",
        "changed": True,
        "made": [{"content_id": content_id, "version": 1}],
    }
    assert events[2].data == {
        "tool": "show_content",
        "input": {"content_id": content_id, "version": 1},
    }
    history = await SqlAlchemyEngineContent(db).history(content_id)
    assert history is not None and [(v.number, v.chat_id) for v in history.versions] == [
        (1, chat.chat_id)
    ]
    activity = (await chat_activity(db, [chat.chat_id]))[chat.chat_id]
    assert activity.materials == (content_id,) and activity.last_at is not None
    told = agent.messages[0]
    assert (
        PLAN in told and "AT-NOTE-1" in told and told.endswith("## message\nMake worked examples.")
    )


async def test_two_chats_change_one_material_from_the_version_each_was_given(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)
    feed, live = feed_over(db), LiveConversations()
    first_agent = _Agent(_make)
    first = lesson_executor(db, first_agent, feed, live)
    chat_a = await start_chat(db, first)
    await say_in(first, db, chat_a, "Make worked examples.")
    content_id = await _made_content_id(feed, chat_a)
    await _approve(db, content_id)

    first_agent.then(_change(content_id, "A's change"))
    await say_in(first, db, chat_a, "Change the mixed step.")

    b_agent = _Agent(
        _change(content_id, "B's change"), _change(content_id, "B's change", base_version=1)
    )
    b = lesson_executor(db, b_agent, feed, live)
    chat_b = await start_chat(db, b)
    await say_in(b, db, chat_b, "Change the mixed step too.")
    unchosen = [e for e in await feed.since(chat_b.chat_id, 0) if e.kind == "turn_done"][-1]
    attached: JsonObject = {ATTACHED: [{"content_id": content_id, "version": 1}]}
    await say_in(b, db, chat_b, "Change v1.", attached)
    await live.close_all()

    assert unchosen.data["changed"] is False and "choose_version" in str(unchosen.data["summary"])
    chosen = [e for e in await feed.since(chat_b.chat_id, 0) if e.kind == "turn_done"][-1]
    assert chosen.data["made"] == [{"content_id": content_id, "version": 3}]
    history = await SqlAlchemyEngineContent(db).history(content_id)
    assert history is not None and history.approved == 1
    assert [(v.number, v.based_on, v.chat_id) for v in history.versions] == [
        (1, None, chat_a.chat_id),
        (2, 1, chat_a.chat_id),
        (3, 1, chat_b.chat_id),
    ]
    user_said = [e for e in await feed.since(chat_b.chat_id, 0) if e.kind == "user_message"][-1]
    assert user_said.data["highlight"] == attached
    assert '"version": 1' in b_agent.messages[-1] and "## attached" in b_agent.messages[-1]


async def _make_without_saving(client: Client, _: str) -> str:
    """Writes every part, then says it is done without calling submit_draft."""
    draft = await tool_json(client, "start_draft", {"type": TYPE, "plan_version_id": PLAN})
    for unit in _units(draft):
        arguments: JsonObject = {
            "draft_id": draft["draft_id"],
            "unit_id": unit["unit_id"],
            "part": part("First"),
        }
        await tool_json(client, "add_part", arguments)
    return "All done, it is ready for you."


async def _save_the_open_draft(client: Client, told: str) -> str:
    draft_id = told.split("Nothing is saved yet: ")[1].split(" ")[0]
    await tool_json(client, "submit_draft", {"draft_id": draft_id})
    return "Saved it."


async def test_a_turn_that_ends_with_an_unsaved_draft_is_sent_back_until_it_is_saved(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)
    agent = _Agent(_make_without_saving, _save_the_open_draft)
    feed, live = feed_over(db), LiveConversations()
    executor = lesson_executor(db, agent, feed, live)
    chat = await start_chat(db, executor)

    await say_in(executor, db, chat, "Make worked examples.")
    await live.close_all()

    done = [e for e in await feed.since(chat.chat_id, 0) if e.kind == "turn_done"]
    assert (
        len(done) == 1
        and done[0].data["changed"] is True
        and done[0].data["summary"] == "Saved it."
    )
    assert len(agent.messages) == 2 and "is still open" in agent.messages[1]


async def test_a_turn_finishes_one_draft_before_it_starts_another(db: AsyncSession) -> None:
    await seed_lesson(db)
    await seed_period(db)
    refused: list[str] = []

    async def make_two_at_once(client: Client, told: str) -> str:
        await _make_without_saving(client, told)
        second = await client.call_tool("start_draft", {"type": TYPE, "plan_version_id": PLAN})
        refused.append(text_of(second) if second.is_error else "")
        return "Started both."

    agent = _Agent(make_two_at_once, _save_the_open_draft, _make)
    feed, live = feed_over(db), LiveConversations()
    executor = lesson_executor(db, agent, feed, live)
    chat = await start_chat(db, executor)

    await say_in(executor, db, chat, "Make worked examples twice.")
    await say_in(executor, db, chat, "Make them again.")
    await live.close_all()

    assert "is still open" in refused[0] and "before you start another draft" in refused[0]
    done = [e for e in await feed.since(chat.chat_id, 0) if e.kind == "turn_done"]
    assert [d.data["changed"] for d in done] == [True, True]


async def test_a_draft_an_earlier_turn_left_open_does_not_stop_a_new_one(db: AsyncSession) -> None:
    await seed_lesson(db)
    await seed_period(db)

    async def leaves_it(_client: Client, _told: str) -> str:
        return "Left it."

    agent = _Agent(_make_without_saving, *[leaves_it] * NUDGES, _make)
    feed, live = feed_over(db), LiveConversations()
    executor = lesson_executor(db, agent, feed, live)
    chat = await start_chat(db, executor)

    await say_in(executor, db, chat, "Make worked examples.")
    await say_in(executor, db, chat, "Make them now.")
    await live.close_all()

    done = [e for e in await feed.since(chat.chat_id, 0) if e.kind == "turn_done"]
    assert [d.data["changed"] for d in done] == [False, True]


async def test_an_agent_cannot_pick_the_version_to_change_for_the_teacher(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)
    feed, live = feed_over(db), LiveConversations()
    a_agent = _Agent(_make)
    maker = lesson_executor(db, a_agent, feed, live)
    chat_a = await start_chat(db, maker)
    await say_in(maker, db, chat_a, "Make worked examples.")
    content_id = await _made_content_id(feed, chat_a)
    await _approve(db, content_id)
    a_agent.then(_change(content_id, "A"))
    await say_in(maker, db, chat_a, "Change the mixed step.")

    # Chat B's agent names version 2 itself, though the teacher attached nothing.
    other = lesson_executor(db, _Agent(_change(content_id, "B", base_version=2)), feed, live)
    chat_b = await start_chat(db, other)
    await say_in(other, db, chat_b, "Change the mixed step too.")
    await live.close_all()

    done = [e for e in await feed.since(chat_b.chat_id, 0) if e.kind == "turn_done"][-1]
    assert done.data["changed"] is False and "choose_version" in str(done.data["summary"])
    history = await SqlAlchemyEngineContent(db).history(content_id)
    assert history is not None and [v.number for v in history.versions] == [1, 2]


async def test_a_plan_the_chat_made_is_found_though_the_lesson_had_none_when_it_began(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)
    version = await db.scalar(select(PlanVersion).where(PlanVersion.version_id == PLAN))
    assert version is not None
    version.run_metadata = {"made_in": "RVT-plan"}
    await db.flush()

    assert await versions_made_in(db, "RVT-plan", LESSON) == {(PLAN_ID, 1)}
    assert await versions_made_in(db, "RVT-other", LESSON) == set()


async def test_the_snapshot_lists_each_material_with_the_version_learners_see(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    await seed_period(db)

    lesson = await lesson_snapshot(db, SqlAlchemyContentRecords(), LESSON)

    assert lesson is not None and lesson.plan_id == PLAN_ID
    assert lesson.facts["plan_version_id"] == PLAN and lesson.facts["plan_approved"] is True
    note = [m for m in lesson.materials if m["content_id"] == "AT-NOTE-1"]
    assert [(m["approved_version"], m["newest_version"]) for m in note] == [(1, 1)]
    assert lesson.newest_version("AT-NOTE-1") == 1 and lesson.newest_version("AT-other") is None
    assert await lesson_snapshot(db, SqlAlchemyContentRecords(), str(uuid.uuid4())) is None
    assert await lesson_snapshot(db, SqlAlchemyContentRecords(), "not-a-lesson") is None


async def test_lesson_chats_are_listed_started_and_written_to_over_http(
    http: tuple[AsyncClient, list[object]],  # noqa: F811
    db: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, _ = http
    await seed_period(db)
    taken: list[tuple[str, Comment, str | None]] = []

    class _Desk:
        async def take(self, lesson: str, comment: Comment, chat: str | None = None) -> int:
            taken.append((lesson, comment, chat))
            return len(taken)

        def standing(self, lesson: str, chat: str | None = None) -> JsonObject:
            return {"working": False}

    monkeypatch.setattr(lesson_chat_routes, "LESSON_DESK", _Desk())
    base = f"/lessons/{LESSON}/chats"

    empty = await client.get(base)
    chat = (await client.post(base, json={"title": "Practice"})).json()
    listed = await client.get(base)
    sent = await client.post(
        f"{base}/{chat['chat_id']}/messages",
        json={"text": " Make it easier. ", "attached": [{"content_id": "AT-NOTE-1", "version": 1}]},
    )
    foreign = await client.post(
        f"{base}/{chat['chat_id']}/messages",
        json={"text": "x", "attached": [{"content_id": "AT-elsewhere", "version": 1}]},
    )
    never_made = await client.post(
        f"{base}/{chat['chat_id']}/messages",
        json={"text": "x", "attached": [{"content_id": "AT-NOTE-1", "version": 9}]},
    )
    unknown_chat = await client.post(f"{base}/RVT-nope/messages", json={"text": "Hello."})
    named = (await client.get(base)).json()
    unknown_lesson = await client.get(f"/lessons/{uuid.uuid4()}/chats")
    dashed = await client.get(f"/lessons/{uuid.UUID(LESSON)}/chats")
    not_an_id = await client.get("/lessons/not-a-lesson/chats")

    assert empty.json() == []
    assert [c["title"] for c in listed.json()] == ["Practice"]
    assert (sent.status_code, sent.json()) == (202, {"waiting": 1})
    assert taken[0][0] == LESSON and taken[0][2] == chat["chat_id"]
    assert taken[0][1].text == "Make it easier."
    assert taken[0][1].highlight == {ATTACHED: [{"content_id": "AT-NOTE-1", "version": 1}]}
    assert (foreign.status_code, never_made.status_code, unknown_chat.status_code) == (
        422,
        422,
        404,
    )
    assert unknown_lesson.json() == []
    assert [c["title"] for c in named] == ["Practice"]
    assert named[0]["materials"] == [] and named[0]["last_at"]
    assert dashed.json() == listed.json() and not_an_id.status_code == 404


async def test_a_chat_with_no_name_is_named_for_its_first_message_over_http(
    http: tuple[AsyncClient, list[object]],  # noqa: F811
    db: AsyncSession,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    client, _ = http
    await seed_period(db)

    class _Desk:
        async def take(self, lesson: str, comment: Comment, chat: str | None = None) -> int:
            return 1

        def standing(self, lesson: str, chat: str | None = None) -> JsonObject:
            return {"working": False}

    monkeypatch.setattr(lesson_chat_routes, "LESSON_DESK", _Desk())
    base = f"/lessons/{LESSON}/chats"
    unnamed = (await client.post(base, json={})).json()
    named = (await client.post(base, json={"title": "Mine"})).json()

    for chat in (unnamed, named):
        text = "Make the slides simpler. Use short words."
        await client.post(f"{base}/{chat['chat_id']}/messages", json={"text": text})
    await client.post(f"{base}/{unnamed['chat_id']}/messages", json={"text": "Something else."})

    titles = {c["chat_id"]: c["title"] for c in (await client.get(base)).json()}
    assert unnamed["title"] is None
    assert titles == {unnamed["chat_id"]: "Make the slides simpler", named["chat_id"]: "Mine"}


async def test_a_failed_turn_names_the_cause_inside_a_task_group() -> None:
    from app.domains.content_engine.infrastructure.lesson_chat import failure_text

    inner = RuntimeError("opencode 1.18.10 found; the adapter needs 2.4.4")
    assert failure_text(ExceptionGroup("unhandled errors in a TaskGroup", [inner])) == str(inner)
    assert failure_text(ExceptionGroup("outer", [ExceptionGroup("inner", [inner])])) == str(inner)
    assert failure_text(TimeoutError()) == "TimeoutError"
