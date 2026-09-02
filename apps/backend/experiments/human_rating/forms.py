"""The tables the sets author: forms a rater fills in, and reference tables.

Every table here carries its kind in an HTML id. pandoc turns the id into a bookmark in
front of the table; :mod:`layout` reads the bookmark to rule and shade the table, then
removes it. A table the material carries has no such bookmark and is left as it is.
"""

from __future__ import annotations

import hashlib
from html import escape

from .protocol import Criterion

KEY_VALUE, LEARNER, RUBRIC, GRID, FINAL, BOX = "kv", "learner", "rubric", "grid", "final", "box"
ID_PREFIX = "hr"
GRID_LABEL_PREFIX = "Your ratings for"


def kind_of(bookmark_name: str) -> str | None:
    """The table kind a pandoc bookmark names, or None for any other bookmark."""
    prefix, _, rest = bookmark_name.partition("-")
    return rest.split("-")[0] if prefix == ID_PREFIX and rest else None


def rating_grid(criteria: tuple[Criterion, ...], columns: tuple[str, ...], tag: str) -> list[str]:
    """An empty grid: one numbered row per criterion, one score cell per column."""
    header = ["Criterion", *[f"{column} score (1–5)" for column in columns], "Comments"]
    rows = [
        [_criterion(number, criterion), *["" for _ in columns], ""]
        for number, criterion in enumerate(criteria, start=1)
    ]
    widths = ["44%", *["12%"] * len(columns), f"{56 - 12 * len(columns)}%"]
    return _table(GRID, widths, header, rows, tag)


def rating_page(
    criteria: tuple[Criterion, ...],
    columns: tuple[str, ...],
    *,
    tag: str,
    heading: str,
    objective: str,
) -> list[str]:
    """One objective's scoring page: what is being rated, the grid, and what each score means.

    The instrument is repeated here rather than referred to: a rater choosing a number
    should not have to turn back to the instructions to recall what the number means.
    """
    return [
        f"### {heading}",
        "",
        f"**Learning objective.** {objective}",
        "",
        *rating_grid(criteria, columns, tag),
        "**What each score means.**",
        "",
        *rubric_matrix(criteria, with_questions=False),
    ]


def rubric_matrix(criteria: tuple[Criterion, ...], *, with_questions: bool = True) -> list[str]:
    """The whole instrument on one page: a row per score, a column per criterion.

    Beside a grid that already asks each criterion's question, the columns carry the
    criterion names alone: the same question twice on one page reads as two questions.
    """
    header = [
        "Score",
        *[
            _criterion(n, c) if with_questions else f"**{n}. {escape(c.name)}**"
            for n, c in enumerate(criteria, start=1)
        ],
    ]
    rows = [
        [f"**{score}**", *[escape(c.descriptors[score - 1]) for c in criteria]]
        for score in range(1, 6)
    ]
    widths = ["9%", *[f"{91 // len(criteria)}%"] * len(criteria)]
    return _table(RUBRIC, widths, header, rows)


def final_ratings(
    criteria: tuple[Criterion, ...],
    objectives: list[str],
    columns: tuple[str, ...],
    closing: str,
) -> list[str]:
    """Every score of the set on one page, copied from the grids. Never an overall score."""
    lines = [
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
    rows = [[f"{n}. {escape(text)}", *["" for _ in heads]] for n, text in enumerate(objectives, 1)]
    widths = ["40%", *[f"{60 // len(heads)}%"] * len(heads)]
    return lines + _table(FINAL, widths, ["Learning objective", *heads], rows)


def comments_box() -> list[str]:
    return _table(BOX, ["100%"], ["Your comments on this set (optional)"], [["&nbsp;"]])


def key_value_table(rows: list[tuple[str, str | list[str]]]) -> list[str]:
    """A label column and a value column, no header row; the renderer shades the labels."""
    return _table(KEY_VALUE, ["24%", "76%"], None, [[escape(k), _value(v)] for k, v in rows])


def objectives_table(objectives: list[str]) -> list[str]:
    rows = [[f"Objective {i}", escape(text)] for i, text in enumerate(objectives, start=1)]
    return _table(KEY_VALUE, ["24%", "76%"], None, rows)


def learner_evidence_table(rows: list[tuple[str, str, str, str]]) -> list[str]:
    header = [
        "Objective",
        "Result on the marked classwork",
        "Instructional band",
        "Interpretation of the evidence",
    ]
    body = [[escape(cell) for cell in row] for row in rows]
    return _table(LEARNER, ["28%", "18%", "12%", "42%"], header, body)


def _criterion(number: int, criterion: Criterion) -> str:
    return f"**{number}. {escape(criterion.name)}** — *{escape(criterion.question)}*"


def _value(value: str | list[str]) -> str:
    if isinstance(value, list):
        items = "".join(f"<li>{escape(item)}</li>" for item in value)
        return f"<ul>{items}</ul>" if value else "—"
    return escape(value)


def _table(
    kind: str,
    widths: list[str],
    header: list[str] | None,
    rows: list[list[str]],
    tag: str = "",
) -> list[str]:
    content = "\x1f".join([tag, *(cell for row in rows for cell in row)])
    digest = hashlib.sha1(content.encode()).hexdigest()[:6]
    columns = "".join(f'<col style="width:{width}">' for width in widths)
    lines = [f'<table id="{ID_PREFIX}-{kind}-{digest}"><colgroup>{columns}</colgroup>']
    if header:
        lines.append(
            "<thead><tr>" + "".join(f"<th>{cell}</th>" for cell in header) + "</tr></thead>"
        )
    lines.append("<tbody>")
    lines += ["<tr>" + "".join(f"<td>{cell}</td>" for cell in row) + "</tr>" for row in rows]
    lines += ["</tbody></table>", ""]
    return lines
