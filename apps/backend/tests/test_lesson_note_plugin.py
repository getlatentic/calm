"""The lesson note engine type, shipped as a plugin: it reads, installs and builds a draft."""

from __future__ import annotations

import json
from pathlib import Path

import pytest
from mcp import Client
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.content.application.plugins import PluginInstaller
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.plugin_store import SqlAlchemyPlugins
from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.content.plugins.reader import folder_digest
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
    SESSION_PLAN,
    ScriptedWriter,
    engine_over,
    seed_lesson,
    server_over,
)
from tests.plugin_folder import read_plugin

SKILLS = ["create-lesson-note"]


def test_the_lesson_note_plugin_is_valid_and_writes_notes_in_four_parts_with_one_skill() -> None:
    plugin, problems = read_plugin(PLUGIN, "lesson-note-engine")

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
        "references/figures.md",
        "references/worked-solutions.md",
    ]


@pytest.mark.asyncio
async def test_installed_it_builds_a_draft_that_is_saved_as_content(db: AsyncSession) -> None:
    await seed_lesson(db)
    plugin, _ = read_plugin(PLUGIN, "lesson-note-engine")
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
    plugin, _ = read_plugin(PLUGIN, "lesson-note-engine")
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
    files = sorted(
        p.relative_to(source) for p in (source / "create-lesson-note").rglob("*") if p.is_file()
    )
    assert sorted(p.relative_to(copied) for p in copied.rglob("*") if p.is_file()) == files
    assert all((copied / f).read_bytes() == (source / f).read_bytes() for f in files)


def _noun_example() -> dict[str, object]:
    return {
        "worked_examples": [
            {
                "problem": "Which kind of noun is Chimaka?",
                "solution": [
                    {"working": "Chimaka → proper noun", "commentary": "It names a person."}
                ],
                "answer": "A proper noun",
            }
        ],
        "classwork": [
            {"question": "Name a common noun.", "answer": "Any noun for a class of things"}
        ],
    }


async def _add_part_for(db: AsyncSession, subject: str) -> tuple[bool, str]:
    await seed_lesson(db)
    await db.execute(
        update(PlanVersion)
        .where(PlanVersion.version_id == PLAN)
        .values(session_plan=SESSION_PLAN | {"subject": subject})
    )
    plugin, _ = read_plugin(PLUGIN, "lesson-note-engine")
    assert plugin is not None
    await PluginInstaller(build_content_catalogue(), SqlAlchemyPlugins()).install(
        db, plugin, folder_digest(PLUGIN), "Researcher"
    )
    with as_the_app():
        async with Client(server_over(db)) as client:
            opened = await client.call_tool(
                "start_draft", {"type": "lesson-note-engine", "plan_version_id": PLAN}
            )
            assert opened.structured_content is not None
            added = await client.call_tool(
                "add_part",
                {
                    "draft_id": opened.structured_content["draft_id"],
                    "unit_id": "s1",
                    "part": _noun_example(),
                },
            )
    return added.is_error, json.dumps([c.model_dump() for c in added.content])


@pytest.mark.asyncio
async def test_a_language_lesson_writes_its_working_as_plain_text(db: AsyncSession) -> None:
    refused, said = await _add_part_for(db, "English Language")

    assert not refused, said


@pytest.mark.asyncio
async def test_a_mathematics_lesson_still_writes_each_working_line_as_a_formula(
    db: AsyncSession,
) -> None:
    refused, said = await _add_part_for(db, "Mathematics")

    assert refused and "between $ signs" in said
