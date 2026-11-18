"""A new material as a plugin folder: what it says, and the files that say it."""

from __future__ import annotations

import json
import re
from dataclasses import dataclass, field
from pathlib import Path

from calm.json_types import JsonObject, JsonValue
from calm.plugins.content_types import Audience
from calm.plugins.manifest import NAMESPACE
from calm.specification.parts import Unit

PLUGIN_SCHEMA = "https://agent-plugins.org/schemas/1.0.0/plugin.schema.json"
_SLUG = re.compile(r"^[a-z][a-z0-9]*(-[a-z0-9]+)*$")
_SLUG_LIMIT = 64


class ScaffoldError(ValueError):
    """A new plugin that cannot be written as asked."""


@dataclass(frozen=True)
class NewMaterial:
    """What a plugin for a new material says, before it is written as files."""

    name: str
    label: str
    description: str
    audience: Audience
    material: str
    reader: str
    unit: Unit
    parts: list[JsonObject]
    requirements: list[str]
    skill_use_when: str
    skill_instructions: str
    skill: str = field(default="")

    def __post_init__(self) -> None:
        """Refuse a name that cannot be a plugin, a type and a skill folder at once."""
        if not _SLUG.match(self.name) or len(self.name) > _SLUG_LIMIT - len("writing-"):
            raise ScaffoldError(
                f"a material's name is lowercase words joined by hyphens: {self.name!r}"
            )
        if not self.skill:
            object.__setattr__(self, "skill", f"writing-{self.name}")


def placeholder(name: str) -> NewMaterial:
    """A material with every field to fill in marked, written one part per lesson objective."""
    label = name.replace("-", " ").capitalize()
    return NewMaterial(
        name=name,
        label=label,
        description=f"TODO: one sentence on what {label.lower()} is, for whom.",
        audience=Audience.LEARNER,
        material=f"TODO: {label.lower()} on one objective of the lesson",
        reader="{reader} who sat in this lesson",
        unit=Unit.LESSON_OBJECTIVE,
        parts=[
            {"name": "title", "description": "TODO: a heading for this objective", "type": "text"},
            {
                "name": "body",
                "description": "TODO: what this objective's part holds",
                "type": "markdown",
            },
        ],
        requirements=["TODO: one rule the writer is checked against, per line."],
        skill_use_when=f"Use when writing {label.lower()} for a lesson objective.",
        skill_instructions="TODO: how to write it well: what to include, what to leave out.\n",
    )


def files_of(new: NewMaterial) -> dict[str, str]:
    """The plugin's files as text, by path inside its folder."""
    artefact = f"{NAMESPACE}/{new.name}.json"
    manifest: JsonObject = {
        "$schema": PLUGIN_SCHEMA,
        "name": new.name,
        "version": "0.1.0",
        "description": new.description,
        "extensions": {NAMESPACE: {"artefacts": [f"./{artefact}"]}},
    }
    requirements: list[JsonValue] = list(new.requirements)
    spec: JsonObject = {
        "type": new.name,
        "label": new.label,
        "audience": new.audience.value,
        "spec": {
            "material": new.material,
            "audience": new.reader,
            "levels": ["class_level"],
            "requirements": requirements,
            "unit": new.unit.value,
            "parts": list(new.parts),
        },
        "skills": [new.skill],
    }
    return {
        "plugin.json": _json(manifest),
        artefact: _json(spec),
        f"skills/{new.skill}/SKILL.md": _skill_markdown(new),
    }


def write_plugin(folder: Path, new: NewMaterial) -> list[Path]:
    """Write the plugin's files into ``folder``, which must be empty or missing."""
    if folder.exists() and any(folder.iterdir()):
        raise ScaffoldError(
            f"{folder} is not empty; a new plugin is written into a folder of its own"
        )
    written = []
    for path, text in files_of(new).items():
        target = folder / path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(text, encoding="utf-8")
        written.append(target)
    return written


def _json(value: JsonObject) -> str:
    return json.dumps(value, indent=2, ensure_ascii=False) + "\n"


def _skill_markdown(new: NewMaterial) -> str:
    front = json.dumps(new.skill_use_when, ensure_ascii=False)
    body = new.skill_instructions.strip()
    return f"---\nname: {new.skill}\ndescription: {front}\n---\n{body}\n"
