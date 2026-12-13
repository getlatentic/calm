"""``choose_version``: the standard tool, bound to its page, that shows a teacher the versions."""

from __future__ import annotations

import json
from datetime import datetime

import pytest
from calm.engine.loop import Request
from calm.specification.types import ArtefactReviewStatus
from calm.versions import MaterialVersion, VersionHistory
from mcp import Client
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.content_engine.infrastructure.content import SqlAlchemyEngineContent
from app.domains.content_engine.mcp.caller import as_the_app
from app.domains.content_engine.mcp.version_picker import PICKER_URI, version_choices
from app.domains.content_engine.mcp.viewer import VIEWER_URI
from tests.content_engine_support import (
    PLAN,
    TYPE,
    ScriptedWriter,
    engine_over,
    part,
    seed_lesson,
    server_over,
)


def test_the_choices_are_newest_first_with_what_each_was_made_from_and_leaves_out() -> None:
    made = datetime(2026, 11, 21, 9, 30)
    history = VersionHistory(
        (
            MaterialVersion(1, None, made),
            MaterialVersion(2, 1, made, chat_id="a", summary="Shorter"),
            MaterialVersion(3, 1, None, chat_id="b"),
        ),
        approved=1,
    )

    choices = version_choices("C-1", "exit-ticket", history)

    assert (choices["content_id"], choices["type"], choices["approved"]) == (
        "C-1",
        "exit-ticket",
        1,
    )
    assert choices["versions"] == [
        {
            "number": 3,
            "based_on": 1,
            "created_at": None,
            "chat_id": "b",
            "summary": None,
            "left_out": [2],
            "approved": False,
        },
        {
            "number": 2,
            "based_on": 1,
            "created_at": "2026-11-21T09:30:00",
            "chat_id": "a",
            "summary": "Shorter",
            "left_out": [3],
            "approved": False,
        },
        {
            "number": 1,
            "based_on": None,
            "created_at": "2026-11-21T09:30:00",
            "chat_id": None,
            "summary": None,
            "left_out": [],
            "approved": True,
        },
    ]


@pytest.mark.asyncio
async def test_choose_version_is_bound_to_its_page_and_lists_the_versions(db: AsyncSession) -> None:
    await seed_lesson(db)
    built = await engine_over(db, ScriptedWriter({"s1": [part("A")], "s2": [part("B")]})).build(
        Request(type=TYPE, plan_version_id=PLAN)
    )
    artefact = await db.scalar(select(Artefact).where(Artefact.artefact_id == built.saved_as))
    assert artefact is not None
    artefact.review_status = ArtefactReviewStatus.APPROVED
    await db.flush()
    await SqlAlchemyEngineContent(db).replace(
        built.saved_as, {"title": "changed"}, based_on=1, made_in="chat-a"
    )

    with as_the_app():
        async with Client(server_over(db)) as client:
            tools = {tool.name: tool for tool in (await client.list_tools()).tools}
            page = (await client.read_resource(PICKER_URI)).contents[0]
            viewer = (await client.read_resource(VIEWER_URI)).contents[0]
            shown = await client.call_tool("choose_version", {"content_id": built.saved_as})

    assert tools["choose_version"].meta["ui"] == {"resourceUri": PICKER_URI}  # type: ignore[index]
    assert page.mime_type == "text/html;profile=mcp-app"
    for html in (page.text, viewer.text):  # type: ignore[union-attr]
        assert "function startApp" in html and "<!--bridge-->" not in html
    choices = json.loads(shown.content[0].text)  # type: ignore[union-attr]
    assert choices["approved"] == 1
    assert [(v["number"], v["based_on"], v["chat_id"]) for v in choices["versions"]] == [
        (2, 1, "chat-a"),
        (1, None, None),
    ]


@pytest.mark.asyncio
async def test_choose_version_refuses_content_that_does_not_exist(db: AsyncSession) -> None:
    with as_the_app():
        async with Client(server_over(db)) as client:
            refused = await client.call_tool("choose_version", {"content_id": "AT-missing"})
    assert refused.is_error


@pytest.mark.asyncio
async def test_show_content_shows_the_version_asked_for_as_it_was(db: AsyncSession) -> None:
    await seed_lesson(db)
    built = await engine_over(db, ScriptedWriter({"s1": [part("A")], "s2": [part("B")]})).build(
        Request(type=TYPE, plan_version_id=PLAN)
    )
    artefact = await db.scalar(select(Artefact).where(Artefact.artefact_id == built.saved_as))
    assert artefact is not None
    artefact.review_status = ArtefactReviewStatus.APPROVED
    await db.flush()
    await SqlAlchemyEngineContent(db).replace(built.saved_as, {"title": "changed"}, based_on=1)

    with as_the_app():
        async with Client(server_over(db)) as client:
            newest = await client.call_tool("show_content", {"content_id": built.saved_as})
            first = await client.call_tool(
                "show_content", {"content_id": built.saved_as, "version": 1}
            )
            never = await client.call_tool(
                "show_content", {"content_id": built.saved_as, "version": 9}
            )

    shown_newest = json.loads(newest.content[0].text)  # type: ignore[union-attr]
    shown_first = json.loads(first.content[0].text)  # type: ignore[union-attr]
    assert (shown_newest["version"], shown_newest["review_status"]) == (2, "pending")
    assert (shown_first["version"], shown_first["review_status"]) == (1, "approved")
    assert [s["part"]["title"] for s in shown_first["content"]["sections"]] == ["A", "B"]
    assert never.is_error
