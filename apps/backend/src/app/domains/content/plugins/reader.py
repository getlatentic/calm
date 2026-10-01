"""Read a plugin folder into a plugin, or into the list of what is wrong with it."""

from __future__ import annotations

import hashlib
import re
from pathlib import Path

from app.domains.artefacts.core.domain.mcp_refs import McpServerRef
from app.domains.artefacts.core.domain.skill_refs import SkillRefError
from app.domains.artefacts.core.domain.specification import ContentSpecification
from app.domains.content.domain.skills import Skill, SkillError
from app.domains.content.domain.types import Audience, ContentTypeDefinition, Engine
from app.domains.content.plugins.artefact import ARTEFACT_FILE, ArtefactFile, read_artefact
from app.domains.content.plugins.manifest import PluginManifest, read_manifest
from app.domains.content.plugins.plugin import Plugin
from app.domains.content.plugins.problems import Problem, Severity, errors_in
from app.domains.content.plugins.servers import read_servers
from app.domains.content.skill_seed import references_of

SKILLS_DIR = "skills"
_FOLDER = re.compile(r"^[a-z0-9][a-z0-9-]*$")


def skill_slug(plugin: str, folder: str) -> str:
    """The slug a plugin's skill is stored under, so two plugins may share a folder name."""
    return re.sub(r"[.]+", "-", f"{plugin}-{folder}")


def _skill(manifest: PluginManifest, folder: Path, name: str) -> tuple[Skill | None, list[Problem]]:
    where = f"{SKILLS_DIR}/{name}/SKILL.md"
    if not _FOLDER.match(name):
        return None, [Problem(ARTEFACT_FILE, f"skills names a folder of lowercase words: {name!r}")]
    path = folder / where
    if not path.is_file():
        return None, [
            Problem(where, f"add SKILL.md for the skill {name} that {ARTEFACT_FILE} lists")
        ]
    try:
        skill = Skill.from_markdown(
            skill_slug(manifest.name, name), path.read_text(encoding="utf-8")
        )
        return skill.with_files(references_of(path.parent)), []
    except SkillError as error:
        return None, [Problem(where, str(error))]


def _skills(
    manifest: PluginManifest, folder: Path, listed: tuple[str, ...]
) -> tuple[tuple[Skill, ...], list[Problem]]:
    found: list[Skill] = []
    problems: list[Problem] = []
    for name in listed:
        skill, faults = _skill(manifest, folder, name)
        problems += faults
        if skill is not None:
            found.append(skill)
    present = {path.parent.name for path in (folder / SKILLS_DIR).glob("*/SKILL.md")}
    problems += [
        Problem(
            f"{SKILLS_DIR}/{name}",
            f"is not listed in {ARTEFACT_FILE}, so no spec pins it",
            Severity.WARNING,
        )
        for name in sorted(present - set(listed))
    ]
    return tuple(found), problems


def _specification(
    manifest: PluginManifest,
    artefact: ArtefactFile,
    skills: tuple[Skill, ...],
    servers: tuple[McpServerRef, ...],
) -> tuple[ContentTypeDefinition | None, ContentSpecification | None, list[Problem]]:
    """The type and spec the artefact file describes, refused as the API would refuse them."""
    try:
        definition = ContentTypeDefinition(
            slug=artefact.type,
            kind=ContentTypeDefinition.kind_for(artefact.type),
            label=artefact.label,
            audience=Audience(artefact.audience),
            engine=Engine.MCP,
            made_from_a_plan_version=artefact.made_from_a_plan_version,
            position=0,
        )
        record = {
            **artefact.spec,
            "kind": definition.kind,
            "revision": 1,
            "skills": [skill.ref().to_record() for skill in skills],
            "mcp": [server.to_record() for server in servers],
        }
        spec = ContentSpecification.from_record(record)
        definition.check(spec)
    except (KeyError, TypeError, ValueError, SkillRefError) as error:
        return None, None, [Problem(ARTEFACT_FILE, f"spec: {error}")]
    return definition, spec, []


def read_plugin(folder: Path) -> tuple[Plugin | None, list[Problem]]:
    """The plugin in ``folder`` and every problem found; no plugin when one is an error."""
    manifest, problems = read_manifest(folder)
    artefact, more = read_artefact(folder)
    problems += more
    if artefact is None:
        return None, problems
    # Without a manifest the skills are still checked, so one read reports every fault.
    skills, more = _skills(manifest or PluginManifest("plugin", "", ""), folder, artefact.skills)
    if manifest is None:
        return None, problems + more
    servers, faults = read_servers(folder, artefact.servers)
    problems += more + faults
    definition, spec, faults = _specification(manifest, artefact, skills, servers)
    problems += faults
    if errors_in(problems) or definition is None or spec is None:
        return None, problems
    return Plugin(manifest, definition, spec, skills, servers), problems


def folder_digest(folder: Path) -> str:
    """A hash of every file in ``folder`` by path and content, so equal folders hash equal."""
    digest = hashlib.sha256()
    for path in sorted(p for p in folder.rglob("*") if p.is_file()):
        digest.update(path.relative_to(folder).as_posix().encode())
        digest.update(b"\0")
        digest.update(path.read_bytes())
        digest.update(b"\0")
    return digest.hexdigest()
