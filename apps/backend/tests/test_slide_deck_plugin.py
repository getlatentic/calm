"""The slide deck type, shipped as a plugin: it reads, installs and builds a draft."""

from __future__ import annotations

from pathlib import Path

import pytest
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.application.plugins import PluginInstaller
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.plugin_store import SqlAlchemyPlugins
from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.content.plugins.reader import folder_digest, read_plugin
from app.domains.content_engine.infrastructure.engine import Request
from tests.content_engine_support import PLAN, ScriptedWriter, engine_over, seed_lesson

PLUGIN = Path(__file__).parents[3] / "plugins" / "slide-deck"
SLIDE = {
    "title": "Adding fractions with one denominator",
    "points": [
        {"point": "$\\frac{1}{4} + \\frac{2}{4}$"},
        {"point": "Add the tops, keep the bottom"},
    ],
    "speaker_notes": "Ask: what stays the same? Watch for learners who add the bottoms too.",
}


def test_the_slide_deck_plugin_is_valid_and_writes_slides_for_each_plan_step() -> None:
    plugin, problems = read_plugin(PLUGIN)

    assert problems == []
    assert plugin is not None
    assert (plugin.definition.slug, plugin.definition.audience.value) == ("slide-deck", "teacher")
    assert plugin.spec.unit is not None and plugin.spec.unit.value == "plan_step"
    assert plugin.spec.parts is not None
    assert [part.name for part in plugin.spec.parts.fields] == ["slides"]
    assert [skill.slug for skill in plugin.skills] == ["writing-lesson-slides"]
    assert all(skill.instructions for skill in plugin.skills)


@pytest.mark.asyncio
async def test_installed_it_builds_a_deck_that_is_saved_as_content(db: AsyncSession) -> None:
    await seed_lesson(db)
    plugin, _ = read_plugin(PLUGIN)
    assert plugin is not None
    await PluginInstaller(build_content_catalogue(), SqlAlchemyPlugins()).install(
        db, plugin, folder_digest(PLUGIN), "Researcher"
    )
    deck = {"slides": [SLIDE]}
    writer = ScriptedWriter({"s1": [deck], "s2": [deck]})

    built = await engine_over(db, writer).build(Request(type="slide-deck", plan_version_id=PLAN))

    record = await SqlAlchemyContentRecords().get(db, built.saved_as)
    assert record is not None
    assert [s["part"] for s in record.manifest["sections"]] == [deck, deck]
