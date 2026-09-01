"""One Part 1 Evaluation Set: a class revision material, rated one objective at a time.

The order follows the rating workflow: the whole material first, for context; the
lesson as the teacher planned it; then one panel per learning objective, each carrying
the plan for that objective, the section that addresses it, and the three scores to
give. Nothing names how the material was produced.
"""

from __future__ import annotations

from typing import Any

from . import material, reference
from .instructions import H1_STEPS, STUDY_LINE, criteria_reference
from .mapping import H1Assignment
from .protocol import H1_CRITERIA, Criterion

SET_HEADING = "Evaluation Set"


def rating_grid(criteria: tuple[Criterion, ...], columns: tuple[str, ...]) -> list[str]:
    """An empty grid a rater fills in place: one row per criterion, one score per column."""
    head = "| Criterion | " + " | ".join(f"{c} score (1–5)" for c in columns) + " | Comments |"
    # The dashes set the relative column widths in the rendered table.
    rule = "|" + "-" * 34 + "|" + ("-" * 10 + "|") * len(columns) + "-" * 26 + "|"
    lines = [head, rule]
    for criterion in criteria:
        cells = " | ".join("" for _ in columns)
        lines.append(f"| **{criterion.name}** — *{criterion.question}* | {cells} | |")
    return lines + [""]


def markdown(assignment: H1Assignment, plan: dict[str, Any], sections: list[dict[str, Any]]) -> str:
    grouped = material.by_objective(sections)
    lines = [
        f"# {SET_HEADING} {assignment.external_id}",
        "",
        f"**Part 1 — Class revision material evaluation** · Rater {assignment.rater_number}",
        "",
        STUDY_LINE + " This set contains one revision material for the lesson below.",
        "",
        "## What to do",
        "",
    ]
    lines += [f"{i}. {step}" for i, step in enumerate(H1_STEPS, start=1)]
    lines += ["", "## The revision material", ""]
    lines += material.whole(sections, level=3)
    lines += [""] + reference.common_reference(plan)
    lines += ["## Your ratings, one learning objective at a time", ""]
    for index, (objective_id, text) in enumerate(reference.objectives(plan), start=1):
        lines += [f"### Learning objective {index}: {text}", ""]
        lines += reference.objective_reference(plan, objective_id)
        lines += ["**The part of the material that addresses this objective**", ""]
        for section in grouped.get(objective_id, []):
            lines += material.one(section, level=4)
        if not grouped.get(objective_id):
            lines += ["*No part of the material addresses this objective.*", ""]
        lines += [f"**Your ratings for learning objective {index}**", ""]
        lines += rating_grid(H1_CRITERIA, ("Your",))
    lines += criteria_reference(H1_CRITERIA, "Rating criteria for Part 1")
    return "\n".join(lines)
