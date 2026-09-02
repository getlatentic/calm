"""One Part 1 Evaluation Set: cover, instructions, the material and its ratings, final page.

The whole material comes first for context, then the lesson as the teacher planned it,
then one panel per learning objective — the teacher's plan for that objective, the part
of the material that addresses it, and an empty grid. Nothing names the condition or the
draw; the set id is the only identifier, and it is the external one.
"""

from __future__ import annotations

from typing import Any

from . import material, reference
from .cover import cover
from .forms import GRID_LABEL_PREFIX, comments_box, final_ratings, rating_grid
from .instructions import H1_STEPS, instructions_page
from .layout import PAGE_BREAK
from .mapping import H1Assignment
from .protocol import H1_CRITERIA

PART_TITLE = "Part 1 — Class revision material evaluation"
NO_OVERALL = "There is no overall score for the whole material."
WELCOME = (
    "You will see one revision material prepared for a mathematics class after the lesson "
    "below, and the lesson as the teacher planned it. Take the learning objectives one at a "
    "time: read the teacher's plan for that objective and the part of the material that "
    "addresses it, then give three independent scores using the criteria on the next page. "
    "Score every objective on its own; there is no overall score for the whole material, "
    "and you are not asked how the material was made."
)


def markdown(assignment: H1Assignment, plan: dict[str, Any], sections: list[dict[str, Any]]) -> str:
    grouped = material.by_objective(sections)
    objectives = reference.objectives(plan)
    lines = cover(
        external_id=assignment.external_id,
        part_title=PART_TITLE,
        rater_number=assignment.rater_number,
        plan=plan,
        welcome=WELCOME,
        contents=[
            "Instructions and criteria",
            "The complete revision material",
            "The lesson as the teacher planned it",
            f"{len(objectives)} rating panels, one per learning objective",
            "Final ratings",
        ],
    )
    lines += [PAGE_BREAK, ""] + instructions_page(H1_STEPS, H1_CRITERIA)
    lines += [PAGE_BREAK, "", "## The revision material", ""]
    lines += reference.material_header(plan)
    lines += material.whole(sections, level=3)
    lines += [""] + reference.lesson_as_planned(plan)
    lines += ["## Your ratings, one learning objective at a time", ""]
    for index, (objective_id, text) in enumerate(objectives, start=1):
        lines += [f"### Learning objective {index}: {text}", ""]
        lines += reference.objective_reference(plan, objective_id)
        lines += ["**The part of the material that addresses this objective**", ""]
        for section in grouped.get(objective_id, []):
            lines += material.one(section, level=4)
        if not grouped.get(objective_id):
            lines += ["*No part of the material addresses this objective.*", ""]
        lines += [f"**{GRID_LABEL_PREFIX} learning objective {index}**", ""]
        lines += rating_grid(H1_CRITERIA, ("Your",), tag=str(index))
    lines += [PAGE_BREAK, ""]
    lines += final_ratings(H1_CRITERIA, [text for _, text in objectives], ("Your",), NO_OVERALL)
    lines += comments_box()
    return "\n".join(lines)
