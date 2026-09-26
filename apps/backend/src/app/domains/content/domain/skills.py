"""Skills: know-how a writer applies, kept as data so any content type can reuse it.

A skill is written as a ``SKILL.md`` file: front matter naming it and saying when to use it,
then the instructions. A spec pins the skills its type is written with, each at a revision,
so content records exactly which know-how shaped it, and a type gains a skill by a new spec
revision, never by code.
"""

from __future__ import annotations

import re
from dataclasses import dataclass

import yaml

from app.domains.artefacts.core.domain.skill_refs import SKILL_SLUG, SkillRef
from app.shared.json_types import JsonObject

_FRONT_MATTER = re.compile(r"\A---\n(.*?)\n---\n(.*)\Z", re.DOTALL)


class SkillError(ValueError):
    """A skill that cannot be used, or a reference to one."""


@dataclass(frozen=True)
class Skill:
    slug: str
    revision: int
    #: What a person calls it.
    name: str
    #: When a writer should use it.
    description: str
    #: The know-how itself, in markdown.
    instructions: str

    def __post_init__(self) -> None:
        """Refuse a skill a writer could not be told how to use."""
        if not SKILL_SLUG.match(self.slug) or len(self.slug) > 64:
            raise SkillError(f"a skill slug is lowercase words joined by hyphens: {self.slug!r}")
        if self.revision < 1:
            raise SkillError(f"{self.slug}: revisions count from 1")
        for field, value in (("name", self.name), ("description", self.description)):
            if not value.strip():
                raise SkillError(f"{self.slug}: a skill has a {field}")
        if not self.instructions.strip():
            raise SkillError(f"{self.slug}: a skill has instructions")

    @classmethod
    def from_markdown(cls, slug: str, text: str) -> Skill:
        """A skill from a ``SKILL.md`` file: front matter, then the instructions."""
        found = _FRONT_MATTER.match(text.replace("\r\n", "\n"))
        if found is None:
            raise SkillError(f"{slug}: SKILL.md starts with front matter between --- lines")
        front = yaml.safe_load(found.group(1))
        if not isinstance(front, dict):
            raise SkillError(f"{slug}: the front matter is a mapping")
        return cls(
            slug=slug,
            revision=int(front.get("revision", 1)),
            name=str(front.get("name", "")),
            description=str(front.get("description", "")),
            instructions=found.group(2).strip(),
        )

    def ref(self) -> SkillRef:
        return SkillRef(self.slug, self.revision)

    def summary(self) -> JsonObject:
        """What a list of skills shows: enough to choose one."""
        return {
            "skill": self.slug,
            "revision": self.revision,
            "name": self.name,
            "description": self.description,
        }

    def for_writer(self) -> JsonObject:
        """The skill as a writer is given it."""
        return {"name": self.name, "use_when": self.description, "instructions": self.instructions}
