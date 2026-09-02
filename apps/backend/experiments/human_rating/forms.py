"""The tables the sets author: forms a rater fills in, and reference tables.

Every table here carries its kind in an HTML id. pandoc turns the id into a bookmark in
front of the table; :mod:`layout` reads the bookmark to rule and shade the table, then
removes it. A table the material carries has no such bookmark and is left as it is.
"""

from __future__ import annotations

import hashlib
from html import escape

from .protocol import Criterion

KEY_VALUE, LEARNER, RUBRIC, GRID, BOX = "kv", "learner", "rubric", "grid", "box"
GUIDE, STEPS = "guide", "steps"
ID_PREFIX = "hr"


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


def scoring_body(
    criteria: tuple[Criterion, ...],
    columns: tuple[str, ...],
    *,
    tag: str,
    objective: str,
    subject: str,
    instruction: str,
) -> list[str]:
    """One objective's scoring page: what is being rated, the grid, and what each score means.

    The criteria ask about "this section", so the page says which section that is. The
    instrument is repeated here rather than referred to: a rater choosing a number should
    not have to turn back to the instructions to recall what the number means.
    """
    return [
        *guide(instruction),
        f"**What you are scoring.** {subject}",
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


def guide(text: str) -> list[str]:
    """One line saying what to do on this page, where the doing happens."""
    return _table(GUIDE, ["100%"], None, [[f"**{escape(text)}**"]])


def step_table(rows: list[tuple[str, str, str]]) -> list[str]:
    """The lesson in order: each step, what it covered, and the objective it served."""
    return _table(
        STEPS,
        ["14%", "44%", "42%"],
        ["Step", "What it covered", "For"],
        [[escape(cell) for cell in row] for row in rows],
    )


def closing_comments(expected: str) -> list[str]:
    """The last page. Scores stay where they were given; nothing is copied here."""
    return [
        "Your scores are on the scoring pages, one for each objective. Nothing is copied here.",
        "",
        f"**Before you finish.** {expected}",
        "",
        "Any general comments on this set are welcome below, and are optional.",
        "",
        *comments_box(),
    ]


def comments_box() -> list[str]:
    return _table(BOX, ["100%"], ["Your comments on this set (optional)"], [["&nbsp;"]])


def key_value_table(rows: list[tuple[str, str | list[str]]]) -> list[str]:
    """A label column and a value column, no header row; the renderer shades the labels."""
    return _table(KEY_VALUE, ["24%", "76%"], None, [[escape(k), _value(v)] for k, v in rows])


def objectives_table(objectives: list[str]) -> list[str]:
    rows = [[f"Objective {i}", escape(text)] for i, text in enumerate(objectives, start=1)]
    return _table(KEY_VALUE, ["24%", "76%"], None, rows)


def class_work_table(rows: list[tuple[str, str, str, str]]) -> list[str]:
    header = [
        "Objective",
        "Result on the marked class work",
        "Instructional band",
        "What the class work showed",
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
