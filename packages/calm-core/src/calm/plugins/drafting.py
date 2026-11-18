"""Draft a new material's plugin from a researcher's description, with the model it is given.

Every attempt is read back by the plugin loader. What the loader refuses goes back to the model,
so what is returned installs, or comes with the problems the last attempt still had.
"""

from __future__ import annotations

import tempfile
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

import dspy
from pydantic import BaseModel, Field

from calm.json_types import JsonObject
from calm.plugins.content_types import Audience
from calm.plugins.problems import errors_in
from calm.plugins.reader import read_plugins
from calm.plugins.scaffold import NewMaterial, ScaffoldError, write_plugin
from calm.specification.parts import Unit

#: How many times the model is asked, each time told what the last attempt got wrong.
ATTEMPTS = 3

FieldKind = Literal[
    "text", "markdown", "maths", "tikz", "whole_number", "yes_no", "list", "group", "items"
]


class DraftedField(BaseModel):
    name: str = Field(description="snake_case, at most 40 characters")
    description: str = Field(description="what the writer puts here, in one line")
    type: FieldKind
    fields: list[DraftedField] = Field(
        default_factory=list, description="the fields of a group, or of each entry of items"
    )
    min_items: int = Field(default=1, description="for list and items: the fewest entries")


class DraftedMaterial(BaseModel):
    label: str = Field(description="what a teacher calls the material, in a few words")
    description: str = Field(description="one sentence: what the material is and who it is for")
    audience: Literal["teacher", "learner"]
    material: str = Field(description="what one part is, e.g. 'flashcards on one objective'")
    reader: str = Field(description="who reads it, naming the reader as {reader}")
    unit: Literal["lesson", "curriculum_objective", "lesson_objective", "plan_step"]
    parts: list[DraftedField] = Field(description="the fields of the part written for each unit")
    requirements: list[str] = Field(description="the rules a checker holds each part to")
    skill_use_when: str = Field(description="one sentence: when a writer should use the skill")
    skill_instructions: str = Field(description="markdown: how to write the material well")


class DraftMaterialPlugin(dspy.Signature):
    """Write the plugin for a new learning material that is made from a teacher's lesson plan.

    A writer drafts the material one part per unit of the lesson, from the approved plan and its
    textbook sources, and a checker holds each part to the requirements. Choose the unit the
    material is naturally split by. Give each part only the fields a reader needs, in reading
    order. Requirements are short, checkable rules about content, not layout. The skill teaches
    the writer what a good part holds and what to leave out; it never mentions the app.
    """

    description: str = dspy.InputField(desc="what the researcher wants the material to be")
    problems: list[str] = dspy.InputField(desc="what the last attempt got wrong; empty at first")
    material: DraftedMaterial = dspy.OutputField()


@dataclass(frozen=True)
class Drafted:
    new: NewMaterial | None
    #: What the loader still refuses in the last attempt; empty when it installs.
    problems: list[str]


class MaterialDrafter:
    def __init__(self, *, lm: dspy.BaseLM) -> None:
        self._lm = lm
        self._draft = dspy.Predict(DraftMaterialPlugin)

    def draft(self, name: str, description: str) -> Drafted:
        problems: list[str] = []
        new: NewMaterial | None = None
        for _ in range(ATTEMPTS):
            with dspy.context(lm=self._lm):
                drafted = self._draft(description=description, problems=problems).material
            new, problems = _checked(name, drafted)
            if not problems:
                break
        return Drafted(new, problems)


def _checked(name: str, drafted: DraftedMaterial) -> tuple[NewMaterial | None, list[str]]:
    """The material as a plugin, and what the loader refuses in it."""
    try:
        new = _new_material(name, drafted)
    except ScaffoldError as error:
        return None, [str(error)]
    with tempfile.TemporaryDirectory() as folder:
        write_plugin(Path(folder), new)
        _, found = read_plugins(Path(folder))
    return new, [f"{problem.file}: {problem.message}" for problem in errors_in(found)]


def _new_material(name: str, drafted: DraftedMaterial) -> NewMaterial:
    return NewMaterial(
        name=name,
        label=drafted.label,
        description=drafted.description,
        audience=Audience(drafted.audience),
        material=drafted.material,
        reader=drafted.reader,
        unit=Unit(drafted.unit),
        parts=[_record(part) for part in drafted.parts],
        requirements=drafted.requirements,
        skill_use_when=drafted.skill_use_when,
        skill_instructions=drafted.skill_instructions,
    )


def _record(drafted: DraftedField) -> JsonObject:
    """A part field as the spec stores it, leaving out what is the default."""
    record: JsonObject = {
        "name": drafted.name,
        "description": drafted.description,
        "type": drafted.type,
    }
    if drafted.fields:
        record["fields"] = [_record(inner) for inner in drafted.fields]
    if drafted.min_items != 1:
        record["min_items"] = drafted.min_items
    return record
