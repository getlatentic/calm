"""What a rater is told, in the words of the Research Assistant Guide.

Nothing here says how a material was produced, names a condition, or hints that one
material is expected to score higher than another. Raters learn that after the study.
"""

from __future__ import annotations

from .protocol import SCALE, Criterion

STUDY_LINE = (
    "This research evaluates mathematics revision materials intended for students to use "
    "after completing a classroom lesson."
)

H1_STEPS: tuple[str, ...] = (
    "Read the complete revision material once for context.",
    "Read the lesson as the teacher planned it, including the learning objectives.",
    "Take the learning objectives one at a time. For each, read the teacher's plan for that "
    "objective and the part of the material that addresses it.",
    "Give three independent scores for that objective, using the criteria below, and add "
    "any comment that explains your score.",
    "Repeat for every learning objective. There is no overall score for the whole material.",
    "When every objective is scored, copy all your scores into the final ratings table on "
    "the last page.",
)

H2_STEPS: tuple[str, ...] = (
    "Read the lesson as the teacher planned it and the learner's classwork evidence.",
    "Take the learning objectives that carry learner evidence one at a time. For each, read "
    "the learner's evidence, then Material A's section and Material B's section for that "
    "objective.",
    "Score Material A independently on the three criteria, then Material B independently on "
    "the same three criteria. A and B may receive identical scores.",
    "Do not choose a winner between A and B, and do not assume that one must score higher.",
    "The complete Material A and Material B are included after the rated objectives, for context.",
    "When every rated objective is scored, copy all your scores into the final ratings "
    "table on the last page.",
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


def scale_lines() -> list[str]:
    lines = ["Each criterion is scored 1 to 5, independently:", ""]
    lines += [f"- **{score}** — {meaning}" for score, meaning in SCALE]
    lines.append("")
    lines.append("Each criterion also has its own specific 1–5 descriptions, given below.")
    return lines


def instructions_page(steps: tuple[str, ...], criteria: tuple[Criterion, ...]) -> list[str]:
    """What to do, the scale, and the full instrument for one part: the page after the cover."""
    lines = ["## Instructions for this set", "", "### What to do", ""]
    lines += [f"{i}. {step}" for i, step in enumerate(steps, start=1)]
    lines += ["", "### The rating scale", ""] + scale_lines() + ["", "### The criteria", ""]
    for number, criterion in enumerate(criteria, start=1):
        lines += [f"#### {number}. {criterion.name}", "", f"*{criterion.question}*", ""]
        lines += ["| Score | Description |", "|----------|" + "-" * 60 + "|"]
        lines += [
            f"| **{score}** | {text} |" for score, text in enumerate(criterion.descriptors, start=1)
        ]
        lines.append("")
        lines += [f"{note}" for note in criterion.notes]
        lines.append("")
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
