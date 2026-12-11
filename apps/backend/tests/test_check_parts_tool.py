"""A writer working through the tools has a second reader check the parts of its draft."""

from __future__ import annotations

import pytest
from calm.drafts.draft import Draft
from calm.engine.drafting.service import DraftingService
from calm.engine.loop import tool_json
from mcp import Client
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content_engine.mcp.caller import as_the_app
from tests.content_engine_support import PLAN, TYPE, part, seed_lesson, server_over

pytestmark = pytest.mark.asyncio


class _Reader:
    """A second reader that faults a part titled "wrong" and passes the rest."""

    def __init__(self) -> None:
        self.read: list[str] = []

    async def errors(self, brief, unit, part):  # type: ignore[no-untyped-def]
        self.read.append(str(part["title"]))
        return ["the answer is wrong."] if part["title"] == "wrong" else []


async def _check(db: AsyncSession, titles: dict[str, str]) -> dict[str, object]:
    reader = _Reader()
    with as_the_app():
        async with Client(server_over(db, checker=lambda: reader)) as client:
            draft = await tool_json(client, "start_draft", {"type": TYPE, "plan_version_id": PLAN})
            for unit, title in titles.items():
                await tool_json(
                    client,
                    "add_part",
                    {"draft_id": draft["draft_id"], "unit_id": unit, "part": part(title)},
                )
            return await tool_json(client, "check_parts", {"draft_id": draft["draft_id"]})


async def test_a_part_the_second_reader_faults_comes_back_with_the_unit_it_is_in(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    checked = await _check(db, {"s1": "right", "s2": "wrong"})
    assert checked == {"errors": ["the s2 part: the answer is wrong."]}


async def test_parts_the_second_reader_passes_come_back_with_no_errors(db: AsyncSession) -> None:
    await seed_lesson(db)
    assert await _check(db, {"s1": "right", "s2": "right"}) == {"errors": []}


async def _submit(db: AsyncSession, steps: list[tuple[str, dict[str, object]]]) -> list[bool]:
    """Run tool calls on one draft, ``{draft_id}`` filled in; whether each call was refused."""
    reader = _Reader()
    refused: list[bool] = []
    with as_the_app():
        async with Client(server_over(db, checker=lambda: reader)) as client:
            draft = await tool_json(client, "start_draft", {"type": TYPE, "plan_version_id": PLAN})
            for unit, title in {"s1": "right", "s2": "wrong"}.items():
                args = {"draft_id": draft["draft_id"], "unit_id": unit, "part": part(title)}
                await tool_json(client, "add_part", args)
            for name, args in steps:
                result = await client.call_tool(name, {"draft_id": draft["draft_id"], **args})
                refused.append(bool(result.is_error))
    return refused


async def test_a_draft_the_second_reader_has_not_read_is_not_submitted(db: AsyncSession) -> None:
    await seed_lesson(db)
    assert await _submit(db, [("submit_draft", {})]) == [True]


async def test_a_draft_the_reader_faulted_is_not_submitted_until_it_is_put_right(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    fixed = {"unit_id": "s2", "part": part("right")}
    refused = await _submit(
        db,
        [
            ("check_parts", {}),
            ("submit_draft", {}),
            ("revise_part", fixed),
            ("submit_draft", {}),
            ("check_parts", {}),
            ("submit_draft", {}),
        ],
    )
    assert refused == [False, True, False, True, False, False]


async def test_a_second_check_reads_only_the_parts_changed_since_the_first(
    db: AsyncSession,
) -> None:
    await seed_lesson(db)
    reader = _Reader()
    with as_the_app():
        async with Client(server_over(db, checker=lambda: reader)) as client:
            draft = await tool_json(client, "start_draft", {"type": TYPE, "plan_version_id": PLAN})
            draft_id = draft["draft_id"]
            for unit, title in {"s1": "right", "s2": "wrong"}.items():
                args = {"draft_id": draft_id, "unit_id": unit, "part": part(title)}
                await tool_json(client, "add_part", args)
            await tool_json(client, "check_parts", {"draft_id": draft_id})
            revised = {"draft_id": draft_id, "unit_id": "s1", "part": part("right again")}
            await tool_json(client, "revise_part", revised)
            checked = await tool_json(client, "check_parts", {"draft_id": draft_id})
    assert sorted(reader.read) == ["right", "right again", "wrong"]
    assert checked == {"errors": ["the s2 part: the answer is wrong."]}


async def test_the_materials_own_faults_come_back_first_with_no_reading_spent(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> None:
    async def crowded(self: DraftingService, draft: Draft) -> list[str]:
        titles = [str(part.get("title")) for part in draft.parts.values()]
        return ["s1: slide 1 has 9 points"] if "crowded" in titles else []

    monkeypatch.setattr(DraftingService, "_issues", crowded)
    await seed_lesson(db)
    reader = _Reader()
    with as_the_app():
        async with Client(server_over(db, checker=lambda: reader)) as client:
            draft = await tool_json(client, "start_draft", {"type": TYPE, "plan_version_id": PLAN})
            draft_id = draft["draft_id"]
            for unit, title in {"s1": "crowded", "s2": "wrong"}.items():
                args = {"draft_id": draft_id, "unit_id": unit, "part": part(title)}
                await tool_json(client, "add_part", args)
            first = await tool_json(client, "check_parts", {"draft_id": draft_id})
            fixed = {"draft_id": draft_id, "unit_id": "s1", "part": part("right")}
            await tool_json(client, "revise_part", fixed)
            second = await tool_json(client, "check_parts", {"draft_id": draft_id})
    assert first == {"errors": ["s1: slide 1 has 9 points"]}
    assert second == {"errors": ["the s2 part: the answer is wrong."]}
    assert sorted(reader.read) == ["right", "wrong"]
