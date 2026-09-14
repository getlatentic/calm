"""Build and verify the four LPCG datasets.

    uv run python -m experiments.dataset_export build [--out DIR] [--replace]
    uv run python -m experiments.dataset_export verify [--out DIR]

The four are always built and verified together: a digest published in one of them can give
back what another rewrote. Nothing here uploads; a dataset is built, checked, and read by a
person before any of it goes anywhere.
"""

from __future__ import annotations

import argparse
from pathlib import Path

from .build import collect, write
from .seal import seal
from .sources import datasets
from .verify import Report, against, leaks, verify

#: Not ``Thesis/dataset``: on a case-insensitive disk that is the private ``Thesis/Dataset``.
DEFAULT_OUT = Path.home() / "Documents/Unilag/Masters/Thesis/public-dataset"


def _print(report: Report) -> None:
    status = "clean" if not report.problems else f"{len(report.problems)} problem(s)"
    unread = ", ".join(f"{count} {suffix}" for suffix, count in sorted(report.unread.items()))
    line = f"  {report.dataset}: {report.files} files, {status}"
    print(f"{line}; not text-read: {unread}" if unread else line)
    for problem in report.problems[:25]:
        print(f"    {problem}")


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("command", choices=("build", "verify"))
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--replace", action="store_true")
    args = parser.parse_args(argv)

    releases = [collect(dataset) for dataset in datasets()]
    replaced = seal(releases)
    if args.command == "build":
        for release in releases:
            print(f"built {release.name} -> {write(release, args.out, replace=args.replace)}")
    print(f"{len(replaced)} digest(s) of an original replaced with the published form's")
    reports = [verify(args.out / release.name) for release in releases]
    for report, release in zip(reports, releases, strict=True):
        report.problems.extend(against(release, args.out / release.name))
        _print(report)
    across = leaks(reports, releases)
    print(f"  across datasets: {f'{len(across)} problem(s)' if across else 'clean'}")
    for problem in across[:25]:
        print(f"    {problem}")
    return 1 if across or any(report.problems for report in reports) else 0


if __name__ == "__main__":
    raise SystemExit(main())
