"""A run's workspace: the folder a harness starts in, with the skills it is to find there.

A harness looks for its project's skills in the folder it is started in, as ``SKILL.md`` files
under ``.agents/skills/<name>/``. The engine's skills are already that format, pinned by a
type's spec at a revision, so a run writes the pinned revisions into a folder of its own and
starts the harness there. The harness then loads a skill when the model asks for it, where the
brief would have carried the text of every skill in every call.
"""

from __future__ import annotations

import hashlib
import json
import re
from collections.abc import Sequence
from dataclasses import dataclass
from pathlib import Path

from app.shared.json_types import JsonObject

#: Where OpenCode and DeepSeek Harness look for a project's skills, from the folder they start in.
SKILLS_DIR = Path(".agents") / "skills"
#: The longest skill name and description an Agent Skills reader accepts.
_NAME_LIMIT = 64
_DESCRIPTION_LIMIT = 1024


class SkillError(ValueError):
    """A pinned skill that a harness would not accept as a skill file."""


def slug_of(name: str) -> str:
    """A skill's name as a harness takes it: lowercase words joined by hyphens."""
    slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
    if not slug or len(slug) > _NAME_LIMIT:
        raise SkillError(f"a skill name is 1 to {_NAME_LIMIT} letters and digits: {name!r}")
    return slug


@dataclass(frozen=True)
class WorkspaceSkill:
    """One pinned skill as a ``SKILL.md`` file."""

    slug: str
    description: str
    instructions: str

    def document(self) -> str:
        """The file: front matter naming the skill and saying when to use it, then the text.

        The values are written as JSON strings, which YAML reads as they are.
        """
        if not self.description.strip() or len(self.description) > _DESCRIPTION_LIMIT:
            raise SkillError(
                f"{self.slug} needs a description of 1 to {_DESCRIPTION_LIMIT} letters"
            )
        name, description = json.dumps(self.slug), json.dumps(self.description)
        return (
            f"---\nname: {name}\ndescription: {description}\n---\n\n{self.instructions.strip()}\n"
        )


def skills_in(draft: JsonObject) -> list[WorkspaceSkill]:
    """The skills the draft's type pins, from its brief."""
    brief = draft.get("brief")
    pinned = brief.get("skills") if isinstance(brief, dict) else None
    found = (
        [entry for entry in pinned if isinstance(entry, dict)] if isinstance(pinned, list) else []
    )
    return [
        WorkspaceSkill(
            slug_of(str(entry["name"])), str(entry["use_when"]), str(entry["instructions"])
        )
        for entry in found
    ]


def without_skills(draft: JsonObject) -> JsonObject:
    """The draft with its brief's skills left out, for a harness that finds them itself."""
    brief = draft.get("brief")
    if not isinstance(brief, dict):
        return draft
    return {**draft, "brief": {name: value for name, value in brief.items() if name != "skills"}}


def write_skills(workspace: Path, skills: Sequence[WorkspaceSkill]) -> None:
    """Write each skill to ``workspace``'s skills folder."""
    for skill in skills:
        folder = workspace / SKILLS_DIR / skill.slug
        folder.mkdir(parents=True, exist_ok=True)
        (folder / "SKILL.md").write_text(skill.document(), encoding="utf-8")


def manifest(skills: Sequence[WorkspaceSkill]) -> JsonObject:
    """What a run's workspace held, to record with it: each skill file's hash, and one for all."""
    files = {skill.slug: hashlib.sha256(skill.document().encode()).hexdigest() for skill in skills}
    overall = hashlib.sha256(json.dumps(files, sort_keys=True).encode()).hexdigest()
    return {"skills": dict(sorted(files.items())), "sha256": overall}
