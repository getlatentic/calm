"""A run's workspace: the pinned skills written as files a harness finds where it starts."""

from __future__ import annotations

from pathlib import Path

import pytest

from app.domains.content_engine.infrastructure.harness.choice import Harness, SkillsMode, loop_for
from app.domains.content_engine.infrastructure.harness.workspace import (
    SkillError,
    WorkspaceSkill,
    manifest,
    skills_in,
    slug_of,
    without_skills,
    write_skills,
)
from app.shared.json_types import JsonObject

SKILL = WorkspaceSkill("show-the-working", "Use for any worked example.", "- Work each line.")


def _draft() -> JsonObject:
    pinned = {
        "name": "Show the working",
        "use_when": "Use for any worked example.",
        "instructions": "- Work each line.",
    }
    return {"draft_id": "d1", "brief": {"material": "notes", "skills": [pinned]}}


@pytest.mark.parametrize(
    ("name", "slug"),
    [("Show the working", "show-the-working"), ("  Shape: by step type! ", "shape-by-step-type")],
)
def test_a_skill_name_becomes_the_slug_a_harness_accepts(name: str, slug: str) -> None:
    assert slug_of(name) == slug


@pytest.mark.parametrize("name", ["", "!!!", "x" * 65])
def test_a_name_no_harness_accepts_is_refused(name: str) -> None:
    with pytest.raises(SkillError):
        slug_of(name)


def test_the_document_is_front_matter_naming_the_skill_then_its_instructions() -> None:
    assert SKILL.document() == (
        '---\nname: "show-the-working"\ndescription: "Use for any worked example."\n---\n\n'
        "- Work each line.\n"
    )


def test_a_description_with_a_colon_and_quotes_stays_one_value() -> None:
    skill = WorkspaceSkill("a", 'Use when: the "step" is a test', "text")

    assert '"Use when: the \\"step\\" is a test"' in skill.document()


@pytest.mark.parametrize("description", ["", "   ", "x" * 1025])
def test_a_description_a_harness_would_not_read_is_refused(description: str) -> None:
    with pytest.raises(SkillError):
        WorkspaceSkill("a", description, "text").document()


def test_the_skills_come_from_the_drafts_brief() -> None:
    assert skills_in(_draft()) == [SKILL]
    assert skills_in({"brief": {}}) == []
    assert skills_in({}) == []


def test_the_draft_without_its_skills_keeps_the_rest_of_its_brief() -> None:
    kept = without_skills(_draft())

    assert kept["brief"] == {"material": "notes"}
    assert kept["draft_id"] == "d1"
    assert skills_in(_draft())


def test_each_skill_is_written_where_a_harness_looks_for_project_skills(tmp_path: Path) -> None:
    write_skills(tmp_path, [SKILL, WorkspaceSkill("other", "Use for others.", "Do it.")])

    written = sorted(path.relative_to(tmp_path).as_posix() for path in tmp_path.rglob("*.md"))
    assert written == [".agents/skills/other/SKILL.md", ".agents/skills/show-the-working/SKILL.md"]
    assert (tmp_path / ".agents/skills/show-the-working/SKILL.md").read_text() == SKILL.document()


def test_the_manifest_changes_with_any_skills_text_and_not_with_their_order() -> None:
    other = WorkspaceSkill("other", "Use for others.", "Do it.")
    changed = WorkspaceSkill("other", "Use for others.", "Do it twice.")

    assert manifest([SKILL, other]) == manifest([other, SKILL])
    assert manifest([SKILL, other])["sha256"] != manifest([SKILL, changed])["sha256"]
    assert manifest([SKILL, other]) != manifest([SKILL])


@pytest.mark.parametrize("harness", [Harness.DSPY, Harness.DEEP_AGENTS])
def test_a_loop_that_reads_no_workspace_is_refused_native_skills(harness: Harness) -> None:
    with pytest.raises(ValueError, match="does not load skills from a workspace"):
        loop_for(harness, skills=SkillsMode.NATIVE)


@pytest.mark.parametrize("harness", [Harness.OPENCODE, Harness.DEEPSEEK, Harness.PI])
def test_opencode_dsh_and_pi_take_native_skills(harness: Harness) -> None:
    loop_for(harness, skills=SkillsMode.NATIVE)
