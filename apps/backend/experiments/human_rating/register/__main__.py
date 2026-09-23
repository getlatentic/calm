"""Recompute every reported result from the study workbook, and write the register into it.

    uv run python -m experiments.human_rating.register            # check, write nothing
    uv run python -m experiments.human_rating.register --write    # also write 60_Results_Register

A check prints how many results reproduce the figure the dissertation prints, and every one that
does not. A write also refuses to proceed unless the register would change only the parts
``xlsx.edited_parts`` names; it writes beside the workbook, re-reads what it wrote, keeps a dated
backup of the original, and only then replaces it.
"""

from __future__ import annotations

import argparse
import os
import shutil
from collections import Counter
from datetime import datetime
from pathlib import Path

import openpyxl

from . import register, xlsx
from .record import Result
from .sources import AUX, MIXED_MODEL, RUN_RECORD, WORKBOOK, Sources

#: Sheets the start sheet's index must list, with the layer each belongs to.
INDEXED = {
    "44_Archive_Reported_Statistics": "ARCHIVE",
    "45_Archive_P2_Result_History": "ARCHIVE",
    "56_Aggregation_Routes": "AUDIT",
    "57_Interval_Diagnostics": "AUDIT",
    "58_Agreement_Recomputed": "AUDIT",
    "59_Number_Provenance": "AUDIT",
    xlsx.REGISTER: "RESULTS",
}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--workbook", type=Path, default=WORKBOOK)
    parser.add_argument("--run-record", type=Path, default=RUN_RECORD)
    parser.add_argument("--mixed-model", type=Path, default=MIXED_MODEL)
    parser.add_argument("--aux", type=Path, default=AUX)
    parser.add_argument("--write", action="store_true")
    args = parser.parse_args(argv)
    sources = Sources(args.workbook, args.run_record, args.mixed_model, args.aux)
    results = register.results(sources)
    failed = _report(results)
    if args.write:
        _write(args.workbook, results)
    return 1 if failed else 0


def _report(results: list[Result]) -> int:
    reported = [r for r in results if not r.status.startswith("archived")]
    tally = Counter(r.reproduces().split(" (")[0] for r in reported)
    print(f"{len(reported)} reported results, {len(results) - len(reported)} archived")
    print("  " + ", ".join(f"{verdict}: {count}" for verdict, count in sorted(tally.items())))
    for result in reported:
        verdict = result.reproduces()
        if verdict != "yes":
            print(f"  {verdict:<16} {result.id:<22} {result.quantity}")
    unresolved = [r.id for r in reported if "unresolved" in r.location]
    if unresolved:
        print(f"  locations not found in the aux file: {', '.join(unresolved)}")
    return tally["NO"]


def _write(workbook: Path, results: list[Result]) -> None:
    parts, infos = xlsx.read(str(workbook))
    rows = [register.cells(result) for result in results]
    updated = xlsx.with_register(
        parts, register.COLUMNS, rows, register.TITLE, register.NOTE, _index(workbook, len(rows))
    )
    allowed = xlsx.edited_parts(updated)
    stray = sorted(
        name for name in updated if parts.get(name) != updated[name] and name not in allowed
    )
    if stray:
        raise SystemExit(f"refusing to write: the register would also change {', '.join(stray)}")
    staged = workbook.with_name(f".{workbook.stem}.staging.xlsx")
    xlsx.write(str(staged), updated, infos)
    _confirm(staged, parts, allowed, len(rows))
    backup = workbook.with_name(
        f"{workbook.stem}.BACKUP-{datetime.now():%Y%m%d-%H%M%S}{workbook.suffix}"
    )
    shutil.copy2(workbook, backup)
    os.replace(staged, workbook)
    print(
        f"wrote {xlsx.REGISTER} ({len(rows)} rows) into {workbook.name}; original kept as "
        f"{backup.name}"
    )


def _index(workbook: Path, register_rows: int) -> list[xlsx.IndexEntry]:
    book = openpyxl.load_workbook(workbook, read_only=True, data_only=True)
    entries = []
    for name, layer in INDEXED.items():
        if name == xlsx.REGISTER:
            entries.append(
                xlsx.IndexEntry(name, layer, register.TITLE, register_rows, register.NOTE)
            )
            continue
        prefix = name.split("_", 1)[0] + "_"
        sheet = book[next(title for title in book.sheetnames if title.startswith(prefix))]
        values = list(sheet.iter_rows(min_row=1, max_row=2, max_col=1, values_only=True))
        title = str(values[0][0])
        if layer == "ARCHIVE" and not title.startswith(xlsx.SUPERSEDED):
            title = xlsx.SUPERSEDED + title
        data_rows = sum(
            1
            for row in sheet.iter_rows(min_row=6, values_only=True)
            if any(v is not None for v in row)
        )
        entries.append(xlsx.IndexEntry(name, layer, title, data_rows, str(values[1][0] or "")))
    return entries


def _confirm(staged: Path, original: xlsx.Parts, allowed: set[str], rows: int) -> None:
    """Unchanged parts stay byte-identical, charts included, and the register reads back."""
    written, _ = xlsx.read(str(staged))
    moved = sorted(
        name for name in original if name not in allowed and written.get(name) != original[name]
    )
    if moved:
        raise SystemExit(f"refusing to replace the workbook: {', '.join(moved)} changed")
    charts = [name for name in original if "/charts/" in name or "/drawings/" in name]
    if any(written.get(name) != original[name] for name in charts):
        raise SystemExit("refusing to replace the workbook: a chart or drawing changed")
    book = openpyxl.load_workbook(staged, read_only=True)
    body = sum(
        1
        for row in book[xlsx.REGISTER].iter_rows(min_row=6, values_only=True)
        if row[0] is not None
    )
    if body != rows:
        raise SystemExit(
            f"refusing to replace the workbook: the register read back {body} rows, not {rows}"
        )
    print(
        f"checked: {len(original) - len(allowed & original.keys())} parts unchanged, "
        f"{len(charts)} chart and drawing parts intact, {body} register rows read back"
    )


if __name__ == "__main__":
    raise SystemExit(main())
