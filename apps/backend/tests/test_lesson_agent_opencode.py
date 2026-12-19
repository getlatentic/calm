"""The lesson's agent on OpenCode, against a stub endpoint: what the model is offered and told,
and that what it saves through the relay is recorded as made in the chat.
"""

from __future__ import annotations

import asyncio
import re
import shutil
from pathlib import Path
from typing import Any

import pytest
from calm.engine.live import LiveConversations
from calm.specification.types import ArtefactReviewStatus
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent
from app.domains.content_engine.infrastructure.harness import opencode_home
from app.domains.content_engine.infrastructure.harness.lesson_brief import (
    CHECK_PREFIX,
    LESSON_PROMPT,
    LESSON_TOOLS,
    as_named_by,
)
from app.domains.content_engine.infrastructure.harness.opencode_feed import TOOL_PREFIX
from app.domains.content_engine.infrastructure.harness.opencode_lesson import OpenCodeLessonAgent
from app.domains.content_engine.infrastructure.harness.opencode_session import Model
from app.domains.content_engine.infrastructure.revision import WHICH_VERSION
from tests.chat_support import feed_on, feed_over
from tests.content_engine_support import PLAN, TYPE, part, seed_lesson
from tests.harness_script import message_text
from tests.lesson_chat_support import (
    lesson_executor,
    lesson_executor_on,
    say_in,
    seed_period,
    start_chat,
)
from tests.openai_stub import answer, stub_model, tool_call

pytestmark = [
    pytest.mark.asyncio,
    pytest.mark.skipif(shutil.which("opencode") is None, reason="install OpenCode 2.4.4"),
]

SUMMARY = "Made worked examples for the lesson."


def _tool_results(body: dict[str, Any]) -> list[str]:
    return [message_text(m) for m in body["messages"] if m["role"] == "tool"]


def _lesson_script(body: dict[str, Any]) -> dict[str, Any]:
    """Open a draft for the lesson, write both steps, save it, and say what was made."""
    results = _tool_results(body)
    if not results:
        return tool_call("engine_start_draft", {"type": TYPE, "plan_version_id": PLAN})
    draft = re.search(r'"draft_id":\s*"([^"]+)"', results[0])
    assert draft, results[0]
    written = len(results) - 1
    if written < 2:
        arguments = {"draft_id": draft.group(1), "unit_id": f"s{written + 1}", "part": part("A")}
        return tool_call("engine_add_part", arguments, call_id=f"call-{written}")
    if written == 2:
        return tool_call("engine_submit_draft", {"draft_id": draft.group(1)}, call_id="call-save")
    return answer(SUMMARY)


async def test_the_lesson_agent_makes_a_material_through_opencode_and_the_chat_records_it(
    db: AsyncSession, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setattr(opencode_home, "SESSIONS_DIR", tmp_path)
    await seed_lesson(db)
    await seed_period(db)
    feed, live = feed_over(db), LiveConversations()

    with stub_model(_lesson_script) as (stub, base_url):
        agent = OpenCodeLessonAgent(Model("stub-model", base_url, "k"))
        executor = lesson_executor(db, agent, feed, live)
        chat = await start_chat(db, executor)
        await say_in(executor, db, chat, "Make worked examples.")
        await live.close_all()

    first = stub.requests[0]
    system = "\n".join(m["content"] for m in first["messages"] if m["role"] == "system")
    offered = {tool["function"]["name"] for tool in first["tools"]}
    assert as_named_by(LESSON_PROMPT, TOOL_PREFIX) in system
    checks = {name for name in offered if name.startswith(f"engine_{CHECK_PREFIX}")}
    assert "engine_check_lesson_plan" in checks
    assert offered == {f"engine_{name}" for name in LESSON_TOOLS} | checks
    users = [message_text(m) for m in first["messages"] if m["role"] == "user"]
    assert PLAN in users[-1] and "## message\nMake worked examples." in users[-1]

    events = await feed.since(chat.chat_id, 0)
    done = [e for e in events if e.kind == "turn_done"][0]
    assert done.data["summary"] == SUMMARY and done.data["changed"] is True
    made = done.data["made"]
    assert isinstance(made, list) and isinstance(made[0], dict)
    history = await SqlAlchemyEngineContent(db).history(str(made[0]["content_id"]))
    assert history is not None
    assert [(v.number, v.chat_id) for v in history.versions] == [(1, chat.chat_id)]
    views = [e.data for e in events if e.kind == "view"]
    shown = {"content_id": made[0]["content_id"], "version": 1}
    assert views == [{"tool": "show_content", "input": shown}]


async def test_the_turn_ends_when_the_agent_shows_the_picker_whatever_it_does_next(
    session_factory: async_sessionmaker[AsyncSession],
    _test_engine: AsyncEngine,
    tmp_path: Path,
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    # Ending the turn cancels the tool call the agent has started meanwhile, perhaps mid-query.
    # Each call has a session of its own, as in the app, so that ends only the call's session.
    monkeypatch.setattr(opencode_home, "SESSIONS_DIR", tmp_path)
    # One connection for the seed: its rows rely on the foreign-key checks it turns off there.
    async with _test_engine.connect() as connection, session_factory(bind=connection) as db:
        await seed_lesson(db)
        await seed_period(db)
        content = SqlAlchemyEngineContent(db)
        content_id = await content.add(
            kind="worked_examples", plan_version_id=PLAN, manifest={"sections": []}, refs={}
        )
        artefact = await db.scalar(select(Artefact).where(Artefact.artefact_id == content_id))
        assert artefact is not None
        artefact.review_status = ArtefactReviewStatus.APPROVED
        await db.flush()
        await content.replace(content_id, {"sections": [], "n": 2}, based_on=1)
        await db.commit()

    def script(body: dict[str, Any]) -> dict[str, Any]:
        if not _tool_results(body):
            return tool_call("engine_choose_version", {"content_id": content_id})
        return tool_call("engine_list_content_types", {}, call_id=f"more-{len(body['messages'])}")

    feed, live = feed_on(session_factory), LiveConversations()
    with stub_model(script) as (stub, base_url):
        executor = lesson_executor_on(
            session_factory, OpenCodeLessonAgent(Model("stub-model", base_url, "k")), feed, live
        )
        async with session_factory() as db:
            chat = await start_chat(db, executor)
            await db.commit()
            await say_in(executor, db, chat, "Change the examples.")
        await live.close_all()
        # How many calls the agent got in before the turn ended depends on the machine's speed;
        # that none follow once it has ended does not.
        requests_at_end = len(stub.requests)
        await asyncio.sleep(0.5)
        assert len(stub.requests) == requests_at_end

    events = await feed.since(chat.chat_id, 0)
    assert [e.kind for e in events if e.kind in ("view", "turn_done", "turn_stopped")] == [
        "view",
        "turn_done",
    ]
    done = [e for e in events if e.kind == "turn_done"][0]
    assert done.data["changed"] is False and done.data["summary"] == WHICH_VERSION
