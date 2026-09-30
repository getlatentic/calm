"""A run's workspace: the folder a harness starts in, with the skills it is to find there.

A harness looks for its project's skills in the folder it is started in, as ``SKILL.md`` files
under ``.agents/skills/<name>/``. The engine's skills are already that format, pinned by a
type's spec at a revision, so a run reads the pinned revisions from the engine's server, writes
them and their reference files into a folder of its own, and starts the harness there. The
harness then loads a skill when the model asks for it, where the brief would have carried the
text of every skill in every call.
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from mcp import Client

from app.domains.artefacts.core.domain.skill_refs import SKILL_SLUG
from app.domains.content.domain.skills import SkillFile
from app.domains.content_engine.infrastructure.engine import resource_json
from app.shared.json_types import JsonObject

#: Where OpenCode and DeepSeek Harness look for a project's skills, from the folder they start in.
SKILLS_DIR = Path(".agents") / "skills"
#: The longest skill name and description an Agent Skills reader accepts.
_NAME_LIMIT = 64
_DESCRIPTION_LIMIT = 1024


class SkillError(ValueError):
    """A pinned skill that a harness would not accept as a skill file."""


@dataclass(frozen=True)
class WorkspaceSkill:
    """One pinned skill as a ``SKILL.md`` file."""

    #: What the harness lists the skill as, and the name of its folder.
    name: str
    description: str
    instructions: str
    files: tuple[SkillFile, ...] = ()

    def document(self) -> str:
        """The file: front matter naming the skill and saying when to use it, then the text.

        The values are written as JSON strings, which YAML reads as they are.
        """
        if not self.description.strip() or len(self.description) > _DESCRIPTION_LIMIT:
            raise SkillError(
                f"{self.name} needs a description of 1 to {_DESCRIPTION_LIMIT} letters"
            )
        name, description = json.dumps(self.name), json.dumps(self.description)
        return (
            f"---\nname: {name}\ndescription: {description}\n---\n\n{self.instructions.strip()}\n"
        )


def _harness_name(slug: str, name: object) -> str:
    """The skill's own name when it is an Agent Skills name, else its slug."""
    fits = isinstance(name, str) and SKILL_SLUG.match(name) and len(name) <= _NAME_LIMIT
    return name if fits and isinstance(name, str) else slug


async def pinned_skills(client: Client, draft: JsonObject) -> list[WorkspaceSkill]:
    """The skills the draft's type pins, each read at its revision from the engine's server."""
    pinned = draft.get("pinned_skills")
    found: list[WorkspaceSkill] = []
    for ref in pinned if isinstance(pinned, list) else []:
        if not isinstance(ref, dict):
            raise SkillError(f"a pinned skill names a skill and a revision: {ref!r}")
        skill = await resource_json(client, f"skill://{ref['skill']}?revision={ref['revision']}")
        files = skill.get("files")
        found.append(
            WorkspaceSkill(
                _harness_name(str(ref["skill"]), skill.get("name")),
                str(skill["description"]),
                str(skill["instructions"]),
                tuple(
                    SkillFile(str(file["path"]), str(file["text"]))
                    for file in files
                    if isinstance(file, dict)
                )
                if isinstance(files, list)
                else (),
            )
        )
    names = [skill.name for skill in found]
    if len(set(names)) != len(names):
        raise SkillError(f"two pinned skills share a name: {sorted(names)}")
    return found


def without_skills(draft: JsonObject) -> JsonObject:
    """The draft with its brief's skills left out, for a harness that finds them itself."""
    brief = draft.get("brief")
    if not isinstance(brief, dict):
        return draft
    return {**draft, "brief": {name: value for name, value in brief.items() if name != "skills"}}


def write_skills(workspace: Path, skills: Sequence[WorkspaceSkill]) -> None:
    """Write each skill to ``workspace``'s skills folder."""
    for skill in skills:
        folder = workspace / SKILLS_DIR / skill.name
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "SKILL.md").write_text(skill.document(), encoding="utf-8")
        for file in skill.files:
            target = folder / file.path
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(file.text, encoding="utf-8")


def _digest(skill: WorkspaceSkill) -> str:
    whole = [skill.document(), *(f"{file.path}\n{file.text}" for file in skill.files)]
    return hashlib.sha256(json.dumps(whole).encode()).hexdigest()


def manifest(skills: Sequence[WorkspaceSkill]) -> JsonObject:
    """What a run's workspace held, to record with it: each skill file's hash, and one for all."""
    files = {skill.name: _digest(skill) for skill in skills}
    overall = hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()
    return {"skills": dict(sorted(files.items())), "sha256": overall}
