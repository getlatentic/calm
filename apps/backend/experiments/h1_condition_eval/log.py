"""The running experiment log — one workbook, appended to by every run.

A workbook rather than a CSV because the log is not one table: the raw per-condition
rows, the run register, and the before/after comparison are three views that want to sit
together and be read side by side.

Sheets
------
``Runs``        one row per (run, lesson, condition) — the raw record, never rewritten.
``Register``    one row per run: label, when, how many lessons, and the run's totals.
``Comparison``  the two most recent labels side by side, with deltas on the numbers the
                current change is meant to move.
"""

from __future__ import annotations

from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from openpyxl import Workbook, load_workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter

LOG_PATH = Path(__file__).parent / "experiment-log.xlsx"

RUN_COLUMNS = [
    "run_label",
    "run_at",
    "lesson",
    "condition",
    "units",
    "evidence_items",
    "evidence_chars",
    "sections",
    "blocks",
    "chars",
    "blocks_with_source_refs",
    "inline_ref_markers",
    "raw_latex_markers",
]
# The numbers this harness exists to watch. `evidence_chars` is the point of scoped note
# evidence; `inline_ref_markers` is the blinding leak; `chars` says whether more evidence
# actually changed the output or merely padded it.
COMPARED = ["evidence_items", "evidence_chars", "chars", "blocks", "inline_ref_markers"]

_HEADER = Font(bold=True, color="FFFFFF")
_HEADER_FILL = PatternFill("solid", fgColor="44546A")
_WORSE = PatternFill("solid", fgColor="F8CBAD")
_BETTER = PatternFill("solid", fgColor="C6E0B4")


def _sheet(book: Workbook, title: str, columns: list[str]) -> Any:
    if title in book.sheetnames:
        return book[title]
    sheet = book.create_sheet(title)
    sheet.append(columns)
    for index, _ in enumerate(columns, start=1):
        cell = sheet.cell(row=1, column=index)
        cell.font, cell.fill = _HEADER, _HEADER_FILL
        cell.alignment = Alignment(horizontal="center")
        width = max(12, len(columns[index - 1]) + 2)
        sheet.column_dimensions[get_column_letter(index)].width = width
    sheet.freeze_panes = "A2"
    return sheet


def _load() -> Workbook:
    if LOG_PATH.exists():
        return load_workbook(LOG_PATH)
    book = Workbook()
    book.remove(book.active)
    return book


def append_run(label: str, rows: list[dict[str, Any]], notes: str = "") -> Path:
    """Add one run to the log and refresh the register and comparison sheets."""
    book = _load()
    run_at = datetime.now(timezone.utc).isoformat(timespec="seconds")

    runs = _sheet(book, "Runs", RUN_COLUMNS)
    for row in rows:
        record = {"run_label": label, "run_at": run_at, **row}
        runs.append([record.get(column, "") for column in RUN_COLUMNS])

    register = _sheet(
        book,
        "Register",
        [
            "run_label",
            "run_at",
            "lessons",
            "conditions",
            "evidence_chars",
            "chars",
            "inline_ref_markers",
            "notes",
        ],
    )
    register.append(
        [
            label,
            run_at,
            len({row["lesson"] for row in rows}),
            len({row["condition"] for row in rows}),
            sum(int(row.get("evidence_chars") or 0) for row in rows),
            sum(int(row.get("chars") or 0) for row in rows),
            sum(int(row.get("inline_ref_markers") or 0) for row in rows),
            notes,
        ]
    )

    _rebuild_comparison(book)
    book.save(LOG_PATH)
    return LOG_PATH


def _rebuild_comparison(book: Workbook) -> None:
    """Two most recent labels side by side. Rewritten each run, never appended to."""
    runs = book["Runs"]
    header = [cell.value for cell in runs[1]]
    records = [
        dict(zip(header, [cell.value for cell in row], strict=False))
        for row in runs.iter_rows(min_row=2)
    ]
    labels: list[str] = []
    for record in records:
        if record["run_label"] not in labels:
            labels.append(str(record["run_label"]))
    if len(labels) < 2:
        return
    before, after = labels[-2], labels[-1]

    if "Comparison" in book.sheetnames:
        book.remove(book["Comparison"])
    suffixes = (before, after, "delta")
    columns = [
        "lesson",
        "condition",
        *[f"{metric}_{tag}" for metric in COMPARED for tag in suffixes],
    ]
    sheet = _sheet(book, "Comparison", columns)

    keyed = {(r["run_label"], r["lesson"], r["condition"]): r for r in records}
    pairs = sorted({(r["lesson"], r["condition"]) for r in records if r["run_label"] == after})
    for lesson, condition in pairs:
        old = keyed.get((before, lesson, condition))
        new = keyed.get((after, lesson, condition))
        if not new:
            continue
        row: list[Any] = [lesson, condition]
        for metric in COMPARED:
            old_value = int(old.get(metric) or 0) if old else 0
            new_value = int(new.get(metric) or 0)
            row += [old_value if old else "", new_value, new_value - old_value if old else ""]
        sheet.append(row)
        # A leak going up is bad; evidence going up is the intended effect.
        for offset, metric in enumerate(COMPARED):
            cell = sheet.cell(row=sheet.max_row, column=3 + offset * 3 + 2)
            delta = row[2 + offset * 3 + 2]
            if not isinstance(delta, int) or delta == 0:
                continue
            worse = delta > 0 if metric == "inline_ref_markers" else delta < 0
            cell.fill = _WORSE if worse else _BETTER
