"""The class test, revision note and lesson plan engine types, shipped as plugins."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import pytest
import yaml
from mcp import Client
from sqlalchemy import update
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.content.application.plugins import PluginInstaller
from app.domains.content.infrastructure.catalogue import build_content_catalogue
from app.domains.content.infrastructure.plugin_store import SqlAlchemyPlugins
from app.domains.content.plugins.reader import folder_digest
from app.domains.content_engine.infrastructure.harness.workspace import (
    SKILLS_DIR,
    pinned_skills,
    write_skills,
)
from app.domains.content_engine.mcp.caller import as_the_app
from tests.content_engine_support import PLAN, SESSION_PLAN, seed_lesson, server_over
from tests.plan_import_support import SECTIONS
from tests.plugin_folder import read_plugin

PLUGINS = Path(__file__).resolve().parents[3] / "plugins"
GROUP_VARS = Path(__file__).resolve().parents[3] / "deploy" / "ansible" / "group_vars" / "all.yml"


@dataclass(frozen=True)
class Kind:
    plugin: str
    folder: str
    audience: str
    unit: str
    parts: tuple[str, ...]
    skill: str
    references: tuple[str, ...]


KINDS = [
    Kind(
        "class-test",
        "class-test-engine",
        "learner",
        "lesson_objective",
        ("questions",),
        "create-class-test",
        ("references/answer-key.md", "references/distractors.md"),
    ),
    Kind(
        "revision-note",
        "revision-note-engine",
        "learner",
        "lesson_objective",
        ("title", "explanation", "figures", "worked_examples", "practice"),
        "create-revision-note",
        ("references/figures.md", "references/worked-examples-and-practice.md"),
    ),
    Kind(
        "lesson-plan",
        "lesson-plan-engine",
        "teacher",
        "curriculum_objective",
        ("lesson_objectives",),
        "create-lesson-plan",
        (
            "references/evaluation-questions.md",
            "references/lesson-context.md",
            "references/steps-and-activities.md",
        ),
    ),
]
IDS = [kind.folder for kind in KINDS]


@pytest.mark.parametrize("kind", KINDS, ids=IDS)
def test_the_plugin_is_valid_with_one_entry_skill_and_its_reference_files(kind: Kind) -> None:
    plugin, problems = read_plugin(PLUGINS / kind.plugin, kind.folder)

    assert problems == [] and plugin is not None
    assert (plugin.definition.slug, plugin.definition.audience.value) == (
        kind.folder,
        kind.audience,
    )
    assert plugin.spec.unit is not None and plugin.spec.unit.value == kind.unit
    assert plugin.spec.parts is not None
    assert [part.name for part in plugin.spec.parts.fields] == list(kind.parts)
    assert [skill.slug for skill in plugin.skills] == [kind.skill]
    assert sorted(file.path for file in plugin.skills[0].files) == list(kind.references)


def test_the_lesson_plan_plugin_accepts_the_parts_a_plan_is_assembled_from() -> None:
    plugin, _ = read_plugin(PLUGINS / "lesson-plan", "lesson-plan-engine")
    assert plugin is not None and plugin.spec.parts is not None
    assert plugin.spec.lesson_parts is not None

    lesson = plugin.spec.lesson_parts.validate(SECTIONS["lesson"])
    objective = plugin.spec.parts.validate(SECTIONS["cur_obj01"])

    assert lesson["intro"] and objective["lesson_objectives"]


@pytest.mark.parametrize("kind", KINDS, ids=IDS)
@pytest.mark.asyncio
async def test_installed_its_skills_reach_a_harness_workspace_as_the_plugin_has_them(
    kind: Kind, db: AsyncSession, tmp_path: Path
) -> None:
    await seed_lesson(db)
    objectives = [{"curriculum_objective_id": "cur_obj01", "objective_text": "Add fractions"}]
    await db.execute(
        update(PlanVersion)
        .where(PlanVersion.version_id == PLAN)
        .values(session_plan=SESSION_PLAN | {"curriculum_objectives": objectives})
    )
    folder = PLUGINS / kind.plugin
    plugin, _ = read_plugin(folder, kind.folder)
    assert plugin is not None
    installer = PluginInstaller(build_content_catalogue(), SqlAlchemyPlugins())
    await installer.install(db, plugin, folder_digest(folder), "Researcher")
    with as_the_app():
        async with Client(server_over(db)) as client:
            opened = await client.call_tool(
                "start_draft", {"type": kind.folder, "plan_version_id": PLAN}
            )
            assert opened.structured_content is not None, opened.content
            skills = await pinned_skills(client, opened.structured_content)
    workspace = tmp_path / "workspace"
    write_skills(workspace, skills)

    source, copied = folder / "skills", workspace / SKILLS_DIR
    files = sorted(p.relative_to(source) for p in (source / kind.skill).rglob("*") if p.is_file())
    assert sorted(p.relative_to(copied) for p in copied.rglob("*") if p.is_file()) == files
    assert all((copied / f).read_bytes() == (source / f).read_bytes() for f in files)


def test_every_plugin_folder_is_installed_by_each_deploy() -> None:
    deployed = yaml.safe_load(GROUP_VARS.read_text())["content_plugins"]

    assert sorted(deployed) == sorted(
        folder.name for folder in PLUGINS.iterdir() if folder.is_dir()
    )
