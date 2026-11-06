"""Read a plugin folder into a plugin, or into the list of what is wrong with it."""

from __future__ import annotations

import hashlib
import re
from dataclasses import replace
from pathlib import Path

from app.domains.artefacts.core.domain.mcp_refs import McpServerRef
from app.domains.artefacts.core.domain.skill_refs import SkillRefError
from app.domains.artefacts.core.domain.specification import ContentSpecification
from app.domains.content.domain.skills import Skill, SkillError, split_skill_markdown
from app.domains.content.domain.types import Audience, ContentTypeDefinition, Engine
from app.domains.content.plugins.artefact import ArtefactFile, read_artefact
from app.domains.content.plugins.manifest import PluginManifest, read_manifest
from app.domains.content.plugins.plugin import Plugin
from app.domains.content.plugins.problems import Problem, Severity, errors_in
from app.domains.content.plugins.servers import ListedTools, read_servers
from app.domains.content.skill_seed import references_of

SKILLS_DIR = "skills"
_FOLDER = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
_RESERVED = ("anthropic", "claude")
#: The longest skill name and description an Agent Skills reader accepts.
_NAME_LIMIT = 64
_DESCRIPTION_LIMIT = 1024


def _naming_faults(where: str, folder_name: str, text: str, skill: Skill) -> list[Problem]:
    """What the Agent Skills format asks of a skill's name and description, and of revision."""
    faults: list[Problem] = []
    if skill.name != folder_name:
        faults.append(
            Problem(where, f"name is {skill.name!r}; it is the folder name, {folder_name!r}")
        )
    if any(word in folder_name for word in _RESERVED):
        faults.append(Problem(where, f"the folder name holds none of {', '.join(_RESERVED)}"))
    if len(folder_name) > _NAME_LIMIT:
        faults.append(Problem(where, f"the folder name is at most {_NAME_LIMIT} letters"))
    if len(skill.description) > _DESCRIPTION_LIMIT:
        faults.append(Problem(where, f"description is at most {_DESCRIPTION_LIMIT} letters"))
    if "revision" in split_skill_markdown(folder_name, text)[0]:
        faults.append(
            Problem(where, "remove revision; installing numbers the revisions", Severity.WARNING)
        )
    return faults


def _unmentioned_references(where: str, skill: Skill) -> list[Problem]:
    """A warning for each reference file that the skill's instructions never name."""
    return [
        Problem(
            where,
            f"{file.path} is not named in the instructions, so nothing says when to read it",
            Severity.WARNING,
        )
        for file in skill.files
        if file.path not in skill.instructions
    ]


def _skill(manifest: PluginManifest, folder: Path, name: str) -> tuple[Skill | None, list[Problem]]:
    where = f"{SKILLS_DIR}/{name}/SKILL.md"
    if not _FOLDER.match(name):
        return None, [
            Problem(manifest.artefact_file, f"skills names a folder of lowercase words: {name!r}")
        ]
    path = folder / where
    if not path.is_file():
        return None, [
            Problem(where, f"add SKILL.md for the skill {name} that {manifest.artefact_file} lists")
        ]
    text = path.read_text(encoding="utf-8")
    try:
        skill = Skill.from_markdown(name, text)
        skill = replace(skill, revision=1, files=references_of(path.parent))
    except SkillError as error:
        return None, [Problem(where, str(error))]
    faults = [*_naming_faults(where, name, text, skill), *_unmentioned_references(where, skill)]
    return (None if errors_in(faults) else skill), faults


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
            f"is not listed in {manifest.artefact_file}, so no spec pins it",
            Severity.WARNING,
        )
        for name in sorted(present - set(listed))
    ]
    return tuple(found), problems


def _slug(artefact: ArtefactFile) -> str:
    return artefact.type or artefact.implements or ""


def _definition(artefact: ArtefactFile) -> ContentTypeDefinition | None:
    """The type a plugin adds; none for a plugin that implements a type that exists."""
    if artefact.type is None:
        return None
    return ContentTypeDefinition(
        slug=artefact.type,
        kind=ContentTypeDefinition.kind_for(artefact.type),
        label=artefact.label,
        audience=Audience(artefact.audience),
        engine=Engine.MCP,
        made_from_a_plan_version=artefact.made_from_a_plan_version,
        position=0,
    )


def _specification(
    manifest: PluginManifest,
    artefact: ArtefactFile,
    skills: tuple[Skill, ...],
    servers: tuple[McpServerRef, ...],
) -> tuple[ContentTypeDefinition | None, ContentSpecification | None, list[Problem]]:
    """The type and spec the artefact file describes, refused as the API would refuse them."""
    try:
        definition = _definition(artefact)
        kind = definition.kind if definition else ContentTypeDefinition.kind_for(_slug(artefact))
        record = {
            **artefact.spec,
            "kind": kind,
            "revision": 1,
            "skills": [skill.ref().to_record() for skill in skills],
            "mcp": [server.to_record() for server in servers],
        }
        spec = ContentSpecification.from_record(record)
        if definition is not None:
            definition.check(spec)
    except (KeyError, TypeError, ValueError, SkillRefError) as error:
        return None, None, [Problem(manifest.artefact_file, f"spec: {error}")]
    return definition, spec, []


def read_plugin(folder: Path) -> tuple[Plugin | None, list[Problem]]:
    """The plugin in ``folder`` and every problem found; no plugin when one is an error."""
    manifest, problems = read_manifest(folder)
    if manifest is None:
        return None, problems
    artefact, more = read_artefact(folder, manifest.artefact)
    problems += more
    if artefact is None:
        return None, problems
    skills, more = _skills(manifest, folder, artefact.skills)
    servers, faults = read_servers(
        folder,
        ListedTools(artefact.servers, artefact.checks, artefact.adds, artefact.files),
        manifest.artefact_file,
    )
    problems += more + faults
    definition, spec, faults = _specification(manifest, artefact, skills, servers)
    files, more = read_files(folder)
    problems += faults + more
    if errors_in(problems) or spec is None:
        return None, problems
    return Plugin(manifest, definition, artefact.implements, spec, skills, servers, files), problems


def _plugin_paths(folder: Path) -> list[Path]:
    """The files a plugin is made of: every file outside a hidden folder or a bytecode cache."""
    return sorted(
        path
        for path in folder.rglob("*")
        if path.is_file()
        and not any(
            part.startswith(".") or part == "__pycache__" for part in path.relative_to(folder).parts
        )
    )


def read_files(folder: Path) -> tuple[dict[str, str], list[Problem]]:
    """The text of every file of the plugin by its path, and a problem for each file not text."""
    files: dict[str, str] = {}
    problems: list[Problem] = []
    for path in _plugin_paths(folder):
        where = path.relative_to(folder).as_posix()
        try:
            files[where] = path.read_text(encoding="utf-8")
        except UnicodeDecodeError:
            problems.append(Problem(where, "is not text; a plugin holds text files only"))
    return files, problems


def folder_digest(folder: Path) -> str:
    """A hash of every file in ``folder`` by path and content, so equal folders hash equal."""
    digest = hashlib.sha256()
    for path in _plugin_paths(folder):
        digest.update(path.relative_to(folder).as_posix().encode())
        digest.update(b"\0")
        digest.update(path.read_bytes())
        digest.update(b"\0")
    return digest.hexdigest()
