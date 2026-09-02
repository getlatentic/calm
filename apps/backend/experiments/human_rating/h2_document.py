"""One Part 2 Evaluation Set: cover, instructions, one learner's evidence and two materials
rated one objective at a time, the complete materials, final page.

Only the objectives that carry learner evidence are rated. For each, the rater sees the
learner's classwork for that objective as it was marked, then Material A's section and
Material B's section, and scores each independently on the three criteria. Which of A
and B is which is fixed by the assignment and appears in the researcher's key, never here.
"""

from __future__ import annotations

from typing import Any

from . import material, reference
from .cover import cover
from .forms import GRID_LABEL_PREFIX, comments_box, final_ratings, rating_grid
from .instructions import H2_STEPS, instructions_page
from .mapping import H2Assignment
from .protocol import BAND_LABELS, H2_CRITERIA
from .render import PAGE_BREAK
from .sources import Materials, ObjectiveEvidence

PART_TITLE = "Part 2 — Student-specific revision material evaluation"
NO_OVERALL = "There is no overall score, and no winner between Material A and Material B."


def evidence_card(evidence: ObjectiveEvidence, objective_text: str, card_id: str) -> list[str]:
    lines = [
        f"**Learner evidence for this objective** *(learner card {card_id})*",
        "",
        f"*Learning objective:* {objective_text}",
        "",
        f"*Result on the marked classwork for this objective:* {evidence.summary}.  ",
        f"*Instructional band:* {BAND_LABELS.get(evidence.band, evidence.band)}.",
        "",
    ]
    if evidence.recorded_misconception:
        lines += [f"*Interpretation of the evidence:* {evidence.recorded_misconception}", ""]
    for i, response in enumerate(evidence.responses, start=1):
        lines += [f"*Classwork question {i}.* {response.question}", ""]
        if response.expected:
            lines += [f"Expected answer: {response.expected}", ""]
        lines += ["The learner wrote:", ""]
        lines += [
            f"> {line}" for line in (response.working or "(no working captured)").splitlines()
        ]
        lines += ["", f"Result: **{response.result}**", ""]
        if response.interpretation:
            lines += [f"Interpretation: {response.interpretation}", ""]
    return lines


def markdown(
    assignment: H2Assignment,
    plan: dict[str, Any],
    materials: Materials,
    evidence: list[ObjectiveEvidence],
) -> str:
    a_sections = materials.p0 if assignment.a == "P0" else materials.p1
    b_sections = materials.p0 if assignment.b == "P0" else materials.p1
    a_by, b_by = material.by_objective(a_sections), material.by_objective(b_sections)
    order = [objective_id for objective_id, _ in reference.objectives(plan)]
    titles = dict(reference.objectives(plan))
    evidence = sorted(evidence, key=lambda item: order.index(item.objective_id))
    lines = cover(
        assignment.external_id,
        PART_TITLE,
        assignment.rater_number,
        plan,
        [
            "Instructions: what to do, the rating scale and the three criteria.",
            "The lesson as the teacher planned it.",
            f"{len(evidence)} rated objectives — for each, the learner's marked classwork, "
            "Material A's section, Material B's section, and your grid.",
            "The complete Material A and the complete Material B, for context.",
            "The final ratings page.",
        ],
    )
    lines += [PAGE_BREAK, ""] + instructions_page(H2_STEPS, H2_CRITERIA)
    lines += [PAGE_BREAK, ""] + reference.common_reference(plan)
    lines += ["## Your ratings, one learning objective at a time", ""]
    lines += [
        "Only the learning objectives for which the learner has marked classwork are rated here.",
        "",
    ]
    for index, item in enumerate(evidence, start=1):
        text = titles.get(item.objective_id, item.objective_id)
        lines += [f"### Rated objective {index}: {text}", ""]
        lines += evidence_card(item, text, assignment.learner_card_id)
        for label, grouped, ident in (("A", a_by, assignment.a_id), ("B", b_by, assignment.b_id)):
            lines += [f"**Material {label} — the section for this objective** *({ident})*", ""]
            for section in grouped.get(item.objective_id, []):
                lines += material.one(section, level=4)
            if not grouped.get(item.objective_id):
                lines += [f"*Material {label} has no section for this objective.*", ""]
        lines += [f"**{GRID_LABEL_PREFIX} rated objective {index}**", ""]
        lines += rating_grid(H2_CRITERIA, ("Material A", "Material B"))
    for label, sections, ident in (
        ("A", a_sections, assignment.a_id),
        ("B", b_sections, assignment.b_id),
    ):
        lines += [f"## The complete Material {label} *({ident})*", ""]
        lines += material.whole(sections, level=3)
        lines.append("")
    lines += [PAGE_BREAK, ""]
    rated = [titles.get(item.objective_id, item.objective_id) for item in evidence]
    lines += final_ratings(H2_CRITERIA, rated, ("A", "B"), NO_OVERALL)
    lines += comments_box()
    return "\n".join(lines)
