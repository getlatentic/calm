"""The lesson note engine type, shipped as a plugin: it reads, installs and builds a draft."""

from __future__ import annotations

from pathlib import Path

import pytest
from mcp import Client
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.content.application.plugins import PluginInstaller
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.plugin_store import SqlAlchemyPlugins
from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.content.plugins.reader import folder_digest, read_plugin
from app.domains.content_engine.infrastructure.engine import Request
from app.domains.content_engine.infrastructure.harness.workspace import (
    SKILLS_DIR,
    pinned_skills,
    write_skills,
)
from app.domains.content_engine.mcp.caller import as_the_app
from experiments.lesson_note_engine.engine_arm import PLUGIN
from tests.content_engine_support import (
    PLAN,
    ScriptedWriter,
    engine_over,
    seed_lesson,
    server_over,
)

SKILLS = ["create-lesson-note"]


def test_the_lesson_note_plugin_is_valid_and_writes_notes_in_four_parts_with_one_skill() -> None:
    plugin, problems = read_plugin(PLUGIN)

    assert problems == []
    assert plugin is not None
    assert (plugin.definition.slug, plugin.definition.audience.value) == (
        "lesson-note-engine",
        "teacher",
    )
    assert plugin.spec.unit is not None and plugin.spec.unit.value == "plan_step"
    assert plugin.spec.parts is not None
    assert [part.name for part in plugin.spec.parts.fields] == [
        "explanation",
        "figures",
        "worked_examples",
        "classwork",
    ]
    assert [skill.slug for skill in plugin.skills] == SKILLS
    assert all(skill.instructions for skill in plugin.skills)
    assert sorted(file.path for file in plugin.skills[0].files) == [
        f"references/{name}.md"
        for name in (
            "classroom-context",
            "figures",
            "pupil-facing-content",
            "step-types",
            "teacher-material",
            "worked-solutions",
        )
    ]


@pytest.mark.asyncio
async def test_installed_it_builds_a_draft_that_is_saved_as_content(db: AsyncSession) -> None:
    await seed_lesson(db)
    plugin, _ = read_plugin(PLUGIN)
    assert plugin is not None
    installer = PluginInstaller(build_content_catalogue(), SqlAlchemyPlugins())
    await installer.install(db, plugin, folder_digest(PLUGIN), "Researcher")
    note = {"classwork": [{"question": "1 + 1", "answer": "2"}]}
    writer = ScriptedWriter({"s1": [note], "s2": [note]})

    built = await engine_over(db, writer).build(
        Request(type="lesson-note-engine", plan_version_id=PLAN)
    )

    record = await SqlAlchemyContentRecords().get(db, built.saved_as)
    assert record is not None
    assert [s["part"] for s in record.manifest["sections"]] == [note, note]
    draft = writer.seen["draft"]
    assert isinstance(draft, dict) and isinstance(draft["brief"], dict)
    assert [s["name"] for s in draft["brief"]["skills"]] == SKILLS


@pytest.mark.asyncio
async def test_installed_its_skills_are_copied_into_a_harness_workspace_as_the_plugin_has_them(
    db: AsyncSession, tmp_path: Path
) -> None:
    await seed_lesson(db)
    plugin, _ = read_plugin(PLUGIN)
    assert plugin is not None
    installer = PluginInstaller(build_content_catalogue(), SqlAlchemyPlugins())
    await installer.install(db, plugin, folder_digest(PLUGIN), "Researcher")
    with as_the_app():
        async with Client(server_over(db)) as client:
            opened = await client.call_tool(
                "start_draft", {"type": "lesson-note-engine", "plan_version_id": PLAN}
            )
            assert opened.structured_content is not None
            skills = await pinned_skills(client, opened.structured_content)
    assert all(skill.has_references for skill in skills)
    workspace = tmp_path / "workspace"
    write_skills(workspace, skills)

    source = PLUGIN / "skills"
    copied = workspace / SKILLS_DIR
    files = sorted(p.relative_to(source) for p in source.rglob("*") if p.is_file())
    assert sorted(p.relative_to(copied) for p in copied.rglob("*") if p.is_file()) == files
    assert all((copied / f).read_bytes() == (source / f).read_bytes() for f in files)
