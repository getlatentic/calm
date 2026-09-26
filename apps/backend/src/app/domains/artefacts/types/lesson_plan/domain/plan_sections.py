"""A lesson plan written in sections: one for the lesson, one for each curriculum objective.

Each curriculum objective's section holds the lesson objectives that teach it, each with its
core step and the questions that check it at the end. Putting the sections together makes
the plan: every ID, and every link between an objective and the steps that teach and check
it, comes from where a part sits, so a writer never types one. A check on the plan names
the section and the place in it that a finding is about.
"""

from __future__ import annotations

from collections.abc import Sequence
from dataclasses import dataclass, field

from app.shared.json_types import JsonObject, JsonValue

#: The fields of the lesson's own part that the plan carries as they are.
LESSON_FIELDS = (
    "theme",
    "entry_behaviour",
    "instructional_materials",
    "misconceptions",
    "references",
    "assessments",
)
_STEP_FIELDS = ("title", "content", "estimated_minutes", "activities")
_OBJECTIVE_FIELDS = ("kc_type", "kc_focus", "source_form", "target_form")

LESSON_SECTION = "lesson"


@dataclass(frozen=True)
class ObjectiveSection:
    """One curriculum objective's section: its ID, its text, and its part so far."""

    curriculum_objective_id: str
    objective_text: str
    part: JsonObject


@dataclass
class PlanPlaces:
    """Where each part of the plan was written: a section, and a path inside its part."""

    steps: dict[str, tuple[str, str, str]] = field(default_factory=dict)
    blocks: dict[tuple[str, int], tuple[str, str]] = field(default_factory=dict)
    objectives: dict[str, tuple[str, str]] = field(default_factory=dict)

    def locate(self, path: Sequence[object]) -> str:
        """The section and place a path into the plan points at."""
        head, rest = (str(path[0]), list(path[1:])) if path else ("", [])
        if head == "steps" and rest and (step := self.steps.get(str(rest[0]))):
            step_id, section, where = step
            rest = rest[1:]
            if len(rest) > 1 and rest[0] == "blocks" and str(rest[1]).isdigit():
                block = self.blocks.get((step_id, int(str(rest[1]))))
                if block is not None:
                    (section, where), rest = block, rest[2:]
            return _place(section, where, rest)
        if head == "lesson_plan_objectives":
            place = self.objectives.get(str(rest[0])) if rest else None
            if place is None:
                return "the curriculum objective parts, at lesson_objectives"
            return _place(*place, rest[1:])
        return _place(LESSON_SECTION, "", [head, *rest] if head else [])


def _place(section: str, where: str, rest: Sequence[object]) -> str:
    inside = ".".join(part for part in (where, *(str(r) for r in rest)) if part)
    return f"the {section} part, at {inside}" if inside else f"the {section} part"


@dataclass(frozen=True)
class AssembledPlan:
    content: JsonObject
    places: PlanPlaces


def _object(value: JsonValue) -> JsonObject:
    return value if isinstance(value, dict) else {}


def _objects(value: JsonValue) -> list[JsonObject]:
    return [item for item in value if isinstance(item, dict)] if isinstance(value, list) else []


class _Assembly:
    """One pass that builds the plan and records where each piece came from."""

    def __init__(self) -> None:
        self.places = PlanPlaces()
        self.objectives: list[JsonObject] = []
        self.core_steps: list[JsonObject] = []
        self.checks: list[tuple[JsonObject, str, str]] = []

    def step(
        self, step_id: str, kind: str, source: JsonObject, section: str, where: str
    ) -> JsonObject:
        step: JsonObject = {"step_id": step_id, "step_kind": kind}
        step |= {name: source[name] for name in _STEP_FIELDS if name in source}
        step["activities"] = source.get("activities", [])
        step["blocks"] = [
            self.block(step_id, index, entry, section, f"{where}.blocks.{index}")
            for index, entry in enumerate(_objects(source.get("blocks")))
        ]
        self.places.steps[step_id] = (step_id, section, where)
        return step

    def block(
        self, step_id: str, index: int, entry: JsonObject, section: str, where: str
    ) -> JsonObject:
        self.places.blocks[(step_id, index)] = (section, where)
        fields = {name: value for name, value in entry.items() if name != "kind"}
        return {"id": f"{step_id}-b{index + 1}", "type": entry.get("kind"), **fields}

    def objective(self, section: ObjectiveSection, index: int, entry: JsonObject) -> None:
        number = len(self.objectives) + 1
        objective_id, where = f"lo{number}", f"lesson_objectives.{index}"
        objective: JsonObject = {
            "lesson_objective_id": objective_id,
            "objective_order": number,
            "curriculum_objective_id": section.curriculum_objective_id,
            "curriculum_objective_text": section.objective_text,
        }
        if "objective" in entry:
            objective["objective_text"] = entry["objective"]
        objective |= {name: entry[name] for name in _OBJECTIVE_FIELDS if name in entry}
        self.objectives.append(objective)
        self.places.objectives[objective_id] = (section.curriculum_objective_id, where)
        self.places.objectives[str(number - 1)] = (section.curriculum_objective_id, where)
        self.core(objective, _object(entry.get("core_step")), section, where)
        for position, question in enumerate(_objects(entry.get("check_questions"))):
            self.checks.append(
                (
                    {**question, "lesson_objective_id": objective_id},
                    section.curriculum_objective_id,
                    f"{where}.check_questions.{position}",
                )
            )

    def core(
        self, objective: JsonObject, source: JsonObject, section: ObjectiveSection, where: str
    ) -> None:
        step_id = f"core{len(self.core_steps) + 1}"
        step = self.step(
            step_id, "core", source, section.curriculum_objective_id, f"{where}.core_step"
        )
        step["lesson_objective_id"] = objective["lesson_objective_id"]
        step["kc_type"] = objective.get("kc_type")
        step["instructional_type"] = instructional_type(step["blocks"])
        self.core_steps.append(step)

    def evaluation(self, source: JsonObject) -> JsonObject:
        step = self.step("evaluation", "evaluation", source, LESSON_SECTION, "evaluation")
        step["instructional_type"] = "check"
        step["blocks"] = [
            self.block("evaluation", index, {"kind": "practice", **question}, section, where)
            for index, (question, section, where) in enumerate(self.checks)
        ]
        return step


def instructional_type(blocks: JsonValue) -> str:
    """How a core step teaches, as its blocks show it."""
    kinds = {block.get("type") for block in _objects(blocks)}
    if "worked_example" in kinds:
        return "explain_example_practice"
    return "explain_practice" if "practice" in kinds else "explain_only"


def assemble_plan(lesson: JsonObject | None, sections: Sequence[ObjectiveSection]) -> AssembledPlan:
    """The plan the sections written so far make, and where each part of it was written."""
    assembly = _Assembly()
    for section in sections:
        for index, entry in enumerate(_objects(section.part.get("lesson_objectives"))):
            assembly.objective(section, index, entry)
    steps: list[JsonObject] = []
    content: JsonObject = {"lesson_plan_objectives": [*assembly.objectives]}
    if lesson is not None:
        content |= {name: lesson[name] for name in LESSON_FIELDS if name in lesson}
        steps.append(
            assembly.step("intro", "intro", _object(lesson.get("intro")), LESSON_SECTION, "intro")
        )
    steps.extend(assembly.core_steps)
    if lesson is not None:
        steps.append(assembly.evaluation(_object(lesson.get("evaluation"))))
    content["steps"] = [*steps]
    for index, step in enumerate(steps):
        assembly.places.steps[str(index)] = assembly.places.steps[str(step["step_id"])]
    return AssembledPlan(content, assembly.places)


def issue_lines(issues: JsonObject, places: PlanPlaces) -> list[str]:
    """Each finding of a check on the plan, said as where in which section it is."""
    lines: list[str] = []
    for check, found in issues.items():
        entries = found if isinstance(found, list) else [found]
        lines.extend(_line(check, entry, places) for entry in entries)
    return list(dict.fromkeys(lines))


def _line(check: str, entry: JsonValue, places: PlanPlaces) -> str:
    if isinstance(entry, dict):
        path = entry.get("path")
        if isinstance(path, list):
            return f"{places.locate(path)}: {entry.get('message')}"
        return f"{check}: {entry}"
    text = str(entry)
    dotted, colon, message = text.partition(": ")
    if colon and " " not in dotted:
        return f"{places.locate(dotted.split('.'))}: {message}"
    return f"{check}: {text}"
