"""The lesson's agent on OpenCode, against a stub endpoint: what the model is offered and told,
and that what it saves through the relay is recorded as made in the chat.
"""

from __future__ import annotations

import re
import shutil
from pathlib import Path
from typing import Any

import pytest
from calm.engine.live import LiveConversations
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent
from app.domains.content_engine.infrastructure.harness import opencode_home
from app.domains.content_engine.infrastructure.harness.lesson_brief import (
    LESSON_PROMPT,
    LESSON_TOOLS,
    as_named_by,
)
from app.domains.content_engine.infrastructure.harness.opencode_feed import TOOL_PREFIX
from app.domains.content_engine.infrastructure.harness.opencode_lesson import OpenCodeLessonAgent
from app.domains.content_engine.infrastructure.harness.opencode_server import Model
from tests.chat_support import feed_over
from tests.content_engine_support import PLAN, TYPE, part, seed_lesson
from tests.harness_script import message_text
from tests.lesson_chat_support import lesson_executor, say_in, seed_period, start_chat
from tests.openai_stub import answer, stub_model, tool_call

pytestmark = [
    pytest.mark.asyncio,
    pytest.mark.skipif(shutil.which("opencode") is None, reason="npm i -g opencode-ai@1.18.32"),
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
    assert {f"engine_{name}" for name in LESSON_TOOLS} <= offered
    assert all(name.startswith("engine_") for name in offered)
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
