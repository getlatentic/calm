"""A host with no drafts of its own checks a draft through the materials server's tools."""

from __future__ import annotations

import pytest
from mcp import Client

from calm_materials.additions import ADDERS
from calm_materials.checks import CHECKS
from calm_materials.server import materials_server

pytestmark = pytest.mark.asyncio

THIN_NOTE = {
    "draft": {
        "type": "revision-note",
        "sections": [{"unit_id": "s1", "label": "s1", "part": {"explanation": "Short."}}],
    },
    "source": None,
}


async def test_the_server_lists_every_check_and_adding_tool() -> None:
    async with Client(materials_server()) as client:
        listed = {tool.name for tool in (await client.list_tools()).tools}

    assert listed == {*CHECKS, *ADDERS}


async def test_a_check_answers_the_faults_of_the_draft_it_is_given() -> None:
    async with Client(materials_server()) as client:
        result = await client.call_tool("check_revision_note", THIN_NOTE)

    assert not result.is_error
    assert result.structured_content is not None
    faults = result.structured_content["faults"]
    assert faults == CHECKS["check_revision_note"](THIN_NOTE)
    assert any("the explanation holds 6 characters" in fault for fault in faults)


async def test_a_check_ignores_the_draft_id_an_app_host_also_sends() -> None:
    async with Client(materials_server()) as client:
        result = await client.call_tool("check_revision_note", {**THIN_NOTE, "draft_id": "D-1"})

    assert not result.is_error


async def test_the_cover_comes_from_the_plan_it_is_given() -> None:
    plan = {"title": "Adding fractions", "subject": "Mathematics", "grade": "JSS1"}
    async with Client(materials_server()) as client:
        result = await client.call_tool("slide_deck_cover", {"plan": plan})

    assert result.structured_content is not None
    cover = result.structured_content["additions"]["cover"]
    assert cover["title"] == "Adding fractions"
    assert "Mathematics" in cover["subtitle"]
