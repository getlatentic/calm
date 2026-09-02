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
from .forms import (
    GRID_LABEL_PREFIX,
    comments_box,
    final_ratings,
    learner_evidence_table,
    rating_page,
)
from .instructions import H2_STEPS, instructions_page
from .layout import PAGE_BREAK, section_page
from .mapping import H2Assignment
from .protocol import BAND_LABELS, H2_CRITERIA
from .sources import Materials, ObjectiveEvidence

PART_TITLE = "Part 2 — Student-specific revision material evaluation"
NO_OVERALL = "There is no overall score, and no winner between Material A and Material B."
WELCOME = (
    "You will see two revision materials, Material A and Material B, prepared for one "
    "learner after the lesson below, together with the learner's marked classwork. The "
    "learner evidence below shows what this learner demonstrated, objective by objective. "
    "For each rated objective, read the evidence, then Material A's section and Material "
    "B's section, and score each material independently using the criteria on the next "
    "page. You are not asked to pick a winner, and neither material is expected to score "
    "higher."
)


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
    rated = [titles.get(item.objective_id, item.objective_id) for item in evidence]
    lines = cover(
        external_id=assignment.external_id,
        part_title=PART_TITLE,
        rater_number=assignment.rater_number,
        plan=plan,
        welcome=WELCOME,
        contents=[
            "Instructions and criteria",
            "Section 1, the lesson as the teacher planned it",
            f"Section 2, your ratings — one page for each of the {len(evidence)} objectives "
            "the learner has classwork for",
            "Sections 3 and 4, the complete Material A and Material B",
            "Section 5, final ratings",
        ],
        extra=[
            "### Per-objective learner evidence",
            "",
            "Only the learning objectives with marked classwork are rated; each is shown in "
            "full before its ratings.",
            "",
            *learner_evidence_table(
                [
                    (
                        text,
                        item.summary,
                        BAND_LABELS.get(item.band, item.band),
                        item.recorded_misconception or "—",
                    )
                    for text, item in zip(rated, evidence, strict=True)
                ]
            ),
        ],
    )
    lines += [PAGE_BREAK, ""] + instructions_page(H2_STEPS, H2_CRITERIA)
    lines += section_page(1, "The lesson as the teacher planned it")
    lines += reference.lesson_as_planned(plan)
    lines += section_page(2, "Your ratings, one learning objective at a time")
    lines += [
        "Only the learning objectives the learner has marked classwork for are rated. Each "
        "is taken on its own: first the learner's evidence and both materials' sections, "
        "then a page for your scores, which repeats the criteria.",
        "",
    ]
    for index, item in enumerate(evidence, start=1):
        if index > 1:
            lines += [PAGE_BREAK, ""]
        text = titles.get(item.objective_id, item.objective_id)
        lines += [f"### Rated objective {index} of {len(evidence)}: {text}", ""]
        lines += evidence_card(item, text, assignment.learner_card_id)
        for label, grouped, ident in (("A", a_by, assignment.a_id), ("B", b_by, assignment.b_id)):
            lines += [f"**Material {label} — the section for this objective** *({ident})*", ""]
            for section in grouped.get(item.objective_id, []):
                lines += material.one(section, level=4)
            if not grouped.get(item.objective_id):
                lines += [f"*Material {label} has no section for this objective.*", ""]
        lines += [PAGE_BREAK, ""]
        lines += rating_page(
            H2_CRITERIA,
            ("Material A", "Material B"),
            tag=str(index),
            heading=f"{GRID_LABEL_PREFIX} rated objective {index} of {len(evidence)}",
            objective=text,
        )
    for number, (label, sections, ident) in enumerate(
        (("A", a_sections, assignment.a_id), ("B", b_sections, assignment.b_id)), start=3
    ):
        lines += section_page(number, f"The complete Material {label} *({ident})*")
        lines += reference.material_header(plan)
        lines += material.whole(sections, level=3)
        lines.append("")
    lines += section_page(5, "Final ratings")
    lines += final_ratings(H2_CRITERIA, rated, ("A", "B"), NO_OVERALL)
    lines += comments_box()
    return "\n".join(lines)
