"""One Part 1 Evaluation Set: the lesson, then every objective read and scored in turn.

The revision material is printed once. Its sections are the objectives' sections, in the
order the material itself sets, so reading Section 2 through is reading the whole material.
Beside each section sits what the teacher taught for that objective, and the scores for it
go on the page that follows. Nothing names the condition or the draw; the set id is the
only identifier, and it is the external one.
"""

from __future__ import annotations

from typing import Any

from . import material, reference
from .cover import cover
from .forms import GRID_LABEL_PREFIX, closing_comments, guide, rating_page
from .instructions import H1_STEPS, instructions_page
from .layout import PAGE_BREAK, PANEL, RULE, section_page
from .mapping import H1Assignment
from .protocol import H1_CRITERIA

PART_TITLE = "Part 1 — Class revision material evaluation"
WELCOME = (
    "You will see one revision material prepared for a mathematics class after the lesson "
    "below. Take the learning objectives one at a time: read what the teacher taught for "
    "that objective and the part of the material that addresses it, then give three "
    "independent scores on the page that follows. Score every objective on its own; there "
    "is no overall score for the whole material, and you are not asked how the material "
    "was made."
)


def markdown(assignment: H1Assignment, plan: dict[str, Any], sections: list[dict[str, Any]]) -> str:
    grouped = material.by_objective(sections)
    objectives = reference.objectives(plan)
    total = len(objectives)
    lines = cover(
        external_id=assignment.external_id,
        part_title=PART_TITLE,
        rater_number=assignment.rater_number,
        plan=plan,
        welcome=WELCOME,
        contents=[
            "Instructions and criteria",
            "Section 1, the lesson",
            f"Section 2, the {total} learning objectives, each read then scored",
            "Section 3, closing comments",
        ],
    )
    lines += [PAGE_BREAK, ""] + instructions_page(H1_STEPS, H1_CRITERIA)
    lines += section_page(1, "The lesson")
    lines += guide(
        "Read this to see what the lesson taught and in what order. Nothing is scored here."
    )
    lines += reference.lesson_at_a_glance(plan)
    lines += section_page(2, "Objective by objective")
    lines += reference.material_header(plan)
    lines += [
        f"The {total} learning objectives follow, each on a reading page and then a scoring "
        "page. The reading pages together hold the complete revision material, in its own "
        "order.",
        "",
    ]
    for index, (objective_id, text) in enumerate(objectives, start=1):
        if index > 1:
            lines += [PAGE_BREAK, ""]
        lines += [f"### Objective {index} of {total}: {text}", ""]
        lines += guide("Read both parts of this page, then give your scores on the next page.")
        lines += reference.taught_for_objective(plan, objective_id)
        lines += [PANEL.format("The revision material for this objective"), "", RULE, ""]
        for section in grouped.get(objective_id, []):
            lines += material.one(section, level=4)
        if not grouped.get(objective_id):
            lines += ["*The material has no section for this objective.*", ""]
        lines += [PAGE_BREAK, ""]
        lines += rating_page(
            H1_CRITERIA,
            ("Your",),
            tag=str(index),
            heading=f"{GRID_LABEL_PREFIX} objective {index} of {total}",
            objective=text,
            instruction="Score this objective only, using the descriptions below.",
        )
    lines += section_page(3, "Closing comments")
    lines += closing_comments(
        f"You should have given {total * len(H1_CRITERIA)} scores in all: "
        f"{len(H1_CRITERIA)} criteria for each of the {total} learning objectives."
    )
    return "\n".join(lines)
