"""The forms a rater fills in place: one rating grid per objective, and the final page.

Every table here opens with a cell the renderer recognises, so it can rule the cells a
rater types into without touching a table the material carries.
"""

from __future__ import annotations

from .protocol import Criterion

GRID_FIRST_CELL = "Criterion"
FINAL_FIRST_CELL = "Learning objective"
COMMENTS_FIRST_CELL = "Your comments on this set (optional)"
FORM_FIRST_CELLS = (GRID_FIRST_CELL, FINAL_FIRST_CELL, COMMENTS_FIRST_CELL)
GRID_LABEL_PREFIX = "Your ratings for"


def rating_grid(criteria: tuple[Criterion, ...], columns: tuple[str, ...]) -> list[str]:
    """An empty grid: one numbered row per criterion, one score cell per column."""
    head = (
        f"| {GRID_FIRST_CELL} | "
        + " | ".join(f"{column} score (1–5)" for column in columns)
        + " | Comments |"
    )
    # The dashes set the relative column widths in the rendered table.
    rule = "|" + "-" * 34 + "|" + ("-" * 10 + "|") * len(columns) + "-" * 26 + "|"
    lines = [head, rule]
    for number, criterion in enumerate(criteria, start=1):
        cells = " | ".join("" for _ in columns)
        lines.append(f"| **{number}. {criterion.name}** — *{criterion.question}* | {cells} | |")
    return lines + [""]


def final_ratings(
    criteria: tuple[Criterion, ...],
    objectives: list[str],
    columns: tuple[str, ...],
    closing: str,
) -> list[str]:
    """Every score of the set on one page, copied from the grids. Never an overall score."""
    lines = [
        "## Final ratings",
        "",
        "Copy each score from the rating grids above, so that every score for this set is "
        f"on this page. {closing}",
        "",
    ]
    lines += [f"**Criterion {n}** — {c.name}.  " for n, c in enumerate(criteria, start=1)]
    if len(columns) > 1:
        lines.append("  ".join(f"**{column}** — Material {column}." for column in columns) + "  ")
    lines.append("")
    heads = [
        f"Criterion {n}" if len(columns) == 1 else f"{n} {column}"
        for n in range(1, len(criteria) + 1)
        for column in columns
    ]
    lines.append(f"| {FINAL_FIRST_CELL} | " + " | ".join(heads) + " |")
    lines.append("|" + "-" * 30 + "|" + ("-" * 12 + "|") * len(heads))
    for number, text in enumerate(objectives, start=1):
        lines.append(f"| {number}. {text} | " + " | ".join("" for _ in heads) + " |")
    return lines + [""]


def comments_box() -> list[str]:
    return [f"| {COMMENTS_FIRST_CELL} |", "|" + "-" * 70 + "|", "| &nbsp; |", ""]
