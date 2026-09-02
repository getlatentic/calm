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
    closing_comments,
    guide,
    learner_evidence_table,
    scoring_body,
)
from .instructions import H2_STEPS, instructions_page
from .layout import PAGE_BREAK, PANEL, RULE, titled_page
from .mapping import H2Assignment
from .protocol import BAND_LABELS, H2_CRITERIA
from .sources import Materials, ObjectiveEvidence

PART_TITLE = "Part 2 — Student-specific revision material evaluation"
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
        PANEL.format("Learner evidence for this objective") + f" *(learner card {card_id})*",
        "",
        RULE,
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
            "The lesson",
            f"the {len(evidence)} objectives with learner classwork, each over four pages",
            "The complete Material A and Material B",
            "Closing comments",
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
    lines += titled_page("The lesson")
    lines += guide(
        "Read this to see what the lesson taught and in what order. Nothing is scored here."
    )
    lines += reference.lesson_at_a_glance(plan)
    for index, item in enumerate(evidence, start=1):
        text = titles.get(item.objective_id, item.objective_id)
        label = f"Objective {index} of {len(evidence)}"
        lines += titled_page(f"{label} — what the teacher taught and what the learner did")
        lines += [f"**Learning objective.** {text}", ""]
        lines += guide("Read this page, then each material's section on the pages that follow.")
        lines += reference.taught_for_objective(plan, item.objective_id)
        lines += evidence_card(item, text, assignment.learner_card_id)
        for name, grouped, ident in (
            ("A", a_by, assignment.a_id),
            ("B", b_by, assignment.b_id),
        ):
            lines += titled_page(f"{label} — Material {name}")
            lines += [
                f"**Learning objective.** {text}  ",
                f"**Topic.** {plan.get('topic')} — {plan.get('subtopic')} *({ident})*",
                "",
            ]
            lines += guide(
                f"This is Material {name}'s section for this objective. Score it with the "
                "other material on the scoring page."
            )
            for section in grouped.get(item.objective_id, []):
                lines += material.one(section, level=3)
            if not grouped.get(item.objective_id):
                lines += [f"*Material {name} has no section for this objective.*", ""]
        named = " and ".join(
            f"Material {name}\u2019s section"
            for name, grouped in (("A", a_by), ("B", b_by))
            if grouped.get(item.objective_id)
        )
        lines += titled_page(f"{label} — your scores")
        lines += scoring_body(
            H2_CRITERIA,
            ("Material A", "Material B"),
            tag=str(index),
            objective=text,
            subject=(
                f"{named} for this objective, on the pages before this one."
                if named
                else "Neither material has a section for this objective."
            ),
            instruction=(
                "Score each material's section for this objective independently, using the "
                "descriptions below."
            ),
        )
    for label, sections, ident in (
        ("A", a_sections, assignment.a_id),
        ("B", b_sections, assignment.b_id),
    ):
        lines += titled_page(f"The complete Material {label} *({ident})*")
        lines += guide(
            "For context only. You have already scored the sections that carry learner "
            "evidence; the rest are not rated."
        )
        lines += reference.material_header(plan)
        lines += material.whole(sections, level=3)
        lines.append("")
    lines += titled_page("Closing comments")
    lines += closing_comments(
        f"You should have given {len(rated) * len(H2_CRITERIA) * 2} scores in all: "
        f"{len(H2_CRITERIA)} criteria for each of Material A and Material B, "
        f"for each of the {len(rated)} rated objectives."
    )
    return "\n".join(lines)
