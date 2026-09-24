"""Import the published study into the app as a concluded, read-only study.

    PYTHONPATH=. uv run python -m experiments.study_import <datasets folder> [--dry-run] [--replace]

The folder is the one ``scripts/fetch_datasets.py`` fetches the datasets into, or the export's
own output. Every file is checked against its dataset's PROVENANCE.json before anything is
written; a dry run writes everything and rolls it back. ``--replace`` withdraws a study already
imported and imports it again, in one transaction.
"""

from __future__ import annotations

import argparse
import asyncio
from dataclasses import asdict
from pathlib import Path

import app.db.metadata  # noqa: F401  (every model, so each mapper can resolve the rest)
from app.db.session import AsyncSessionLocal, engine
from experiments.study_import.dataset import DatasetMismatchError, ReleasedStudy
from experiments.study_import.importer import AlreadyImportedError, import_study
from experiments.study_import.school import CurriculumNotSeededError


async def _main(root: Path, *, dry_run: bool, replace: bool) -> None:
    try:
        async with AsyncSessionLocal() as db:
            report = await import_study(
                db, ReleasedStudy(root), commit=not dry_run, replace=replace
            )
    finally:
        await engine.dispose()
    verb = "would import" if dry_run else "imported"
    print(
        f"{verb}: "
        + ", ".join(f"{key.replace('_', ' ')} {value}" for key, value in asdict(report).items())
    )


def main() -> None:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("root", type=Path, help="the folder holding both published datasets")
    parser.add_argument("--dry-run", action="store_true", help="write it all, then roll it back")
    parser.add_argument(
        "--replace", action="store_true", help="withdraw a study already imported, then import"
    )
    arguments = parser.parse_args()
    try:
        asyncio.run(_main(arguments.root, dry_run=arguments.dry_run, replace=arguments.replace))
    except (AlreadyImportedError, CurriculumNotSeededError, DatasetMismatchError) as refusal:
        raise SystemExit(f"not imported: {refusal}") from refusal


if __name__ == "__main__":
    main()
