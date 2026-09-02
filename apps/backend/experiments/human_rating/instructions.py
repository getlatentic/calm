"""What a rater is told, in the words of the Research Assistant Guide.

Nothing here says how a material was produced, names a condition, or hints that one
material is expected to score higher than another. Raters learn that after the study.
"""

from __future__ import annotations

from .forms import rubric_matrix
from .protocol import SCALE, Criterion

STUDY_LINE = (
    "This research evaluates mathematics revision materials intended for students to use "
    "after completing a classroom lesson."
)

H1_STEPS: tuple[str, ...] = (
    "Read Section 1 to see what the lesson taught and in what order.",
    "Read the material pages of Section 2 straight through once. Together they are the "
    "complete revision material, in its own order.",
    "Then take the learning objectives one at a time. On each reading page, read what the "
    "teacher taught for that objective, then the revision material for that objective.",
    "On the scoring page that follows it, give three independent scores using the criteria "
    "printed there, and add any comment that explains a score.",
    "Repeat for every learning objective. There is no overall score for the whole material.",
    "Add any general comments on the last page. Your scores stay where you gave them.",
)

H2_STEPS: tuple[str, ...] = (
    "Read the lesson as the teacher planned it and the learner's classwork evidence.",
    "Take the learning objectives that carry learner evidence one at a time. For each, read "
    "the learner's evidence, then Material A's section and Material B's section for that "
    "objective.",
    "Score Material A independently on the three criteria, then Material B independently on "
    "the same three criteria. A and B may receive identical scores.",
    "Do not choose a winner between A and B, and do not assume that one must score higher.",
    "The complete Material A and Material B follow the rated objectives, for context. They "
    "include sections that carry no learner evidence and are not rated.",
    "Add any general comments on the last page. Your scores stay where you gave them.",
)

DO: tuple[str, ...] = (
    "Use the supplied rating criteria.",
    "Make your own professional judgement.",
    "Complete every required field.",
    "Use the information provided in each Evaluation Set.",
)

DO_NOT: tuple[str, ...] = (
    "Discuss your ratings with other raters.",
    "Look for a preferred answer.",
    "Allow another person's judgement to influence yours.",
    "Ask the research assistant what score to give.",
)


def scale_line() -> str:
    scale = "; ".join(f"**{score}** — {meaning}" for score, meaning in SCALE)
    return f"**The scale.** Each criterion is scored 1 to 5, independently: {scale}."


def instructions_page(steps: tuple[str, ...], criteria: tuple[Criterion, ...]) -> list[str]:
    """What to do, the scale, and the whole instrument, on the one page after the cover."""
    lines = ["## Instructions", "", "**What to do.**", ""]
    lines += [f"{i}. {step}" for i, step in enumerate(steps, start=1)]
    lines += ["", scale_line(), ""]
    lines += ["**The criteria.** Give each criterion the score whose description fits best:", ""]
    lines += rubric_matrix(criteria)
    guidance = [
        f"- *{n}. {c.name}.* " + " ".join(c.notes)
        for n, c in enumerate(criteria, start=1)
        if c.notes
    ]
    if guidance:
        lines += ["**Guidance.**", "", *guidance, ""]
    return lines


def general_instructions_markdown(rater_number: int) -> str:
    lines = [
        "# General instructions for raters",
        "",
        f"**Rater {rater_number}**",
        "",
        "Thank you for participating in this research. " + STUDY_LINE,
        "",
        "## Part 1: Class revision material evaluation",
        "",
        "You will evaluate revision materials intended for a mathematics class. For each "
        "Evaluation Set:",
        "",
    ]
    lines += [f"{i}. {step}" for i, step in enumerate(H1_STEPS, start=1)]
    lines += [
        "",
        "Evaluate each material independently.",
        "",
        "## Part 2: Student-specific revision material evaluation",
        "",
        "You will evaluate two revision materials for an individual student. Each Evaluation "
        "Set contains information about the student's classwork performance, Material A, and "
        "Material B. For each Evaluation Set:",
        "",
    ]
    lines += [f"{i}. {step}" for i, step in enumerate(H2_STEPS, start=1)]
    lines += ["", "## Please", ""] + [f"- {item}" for item in DO]
    lines += ["", "## Please do not", ""] + [f"- {item}" for item in DO_NOT]
    lines += [
        "",
        "**There is no preferred score or expected result.**",
        "",
        "If you are unsure where to enter a response, ask the research assistant for assistance.",
        "",
    ]
    return "\n".join(lines)
