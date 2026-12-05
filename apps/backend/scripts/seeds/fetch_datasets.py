"""Download the project's datasets from the Hugging Face Hub at their pinned commits, checked.

    PYTHONPATH=. uv run python scripts/seeds/fetch_datasets.py [--experiments] [--root DIR]

``dataset/datasets.lock.json`` pins each dataset (see ``experiments/dataset_lock.py``). Each one
is kept in ``dataset/hub/<name>/`` as the Hub lays it out, and only the files missing there or
unlike their recorded SHA-256 are downloaded. A ``PROVENANCE.json`` that is not the one the
lock pins, or a downloaded file unlike its record, refuses the whole fetch before anything is
copied. Then each file of a folder the lock places is copied to where the code reads it, unless
an identical copy is already there. A file in a placed folder that the dataset does not have is
reported and left for a person to remove.

Without ``--experiments`` only the curriculum, scheme of work, textbook and objective linkage
are fetched: what the seed chain reads. ``--experiments`` adds the lesson plans, notes, coding
inputs, eval sets, study runs and ratings, which the experiments, their tests and the study
import read.
"""

from __future__ import annotations

import argparse
import glob
import hashlib
import json
import shutil
from collections.abc import Callable
from dataclasses import dataclass
from pathlib import Path

from huggingface_hub import snapshot_download

from app.config import BACKEND_DIR
from experiments.dataset_lock import LOCK, PROVENANCE, Pinned, load_lock

#: Finder writes this into any folder it shows; it is never part of a dataset.
DESKTOP_JUNK = frozenset({".DS_Store"})


@dataclass(frozen=True)
class Fetched:
    pinned: Pinned
    #: Every file the lock takes from the dataset, with its recorded SHA-256.
    digests: dict[str, str]
    downloaded: frozenset[str] = frozenset()
    refused: str | None = None


def fetch(pinned: Pinned, root: Path, snapshot: Callable[..., str]) -> Fetched:
    """Bring the dataset's mirror to the pinned commit, downloading only what it lacks."""
    folder = pinned.mirror(root)

    def download(patterns: list[str]) -> None:
        snapshot(
            repo_id=pinned.repo,
            repo_type="dataset",
            revision=pinned.revision,
            local_dir=str(folder),
            allow_patterns=patterns,
        )

    if _sha256(folder / PROVENANCE) != pinned.provenance_sha256:
        download([PROVENANCE])
        if _sha256(folder / PROVENANCE) != pinned.provenance_sha256:
            return Fetched(pinned, {}, refused=f"{PROVENANCE} is not the one {LOCK} pins")
    record = json.loads((folder / PROVENANCE).read_text(encoding="utf-8"))
    digests = {e["path"]: e["sha256"] for e in record["files"] if pinned.takes(e["path"])}
    wanted = sorted(path for path, digest in digests.items() if _sha256(folder / path) != digest)
    if wanted:
        download([glob.escape(path) for path in wanted])
    return Fetched(pinned, digests, frozenset(wanted))


def problems(fetched: Fetched, root: Path) -> list[str]:
    """Everything that makes a fetched dataset unfit to copy out."""
    name = fetched.pinned.repo
    if fetched.refused:
        return [f"{name}: {fetched.refused}"]
    folder = fetched.pinned.mirror(root)
    found = []
    for path in sorted(fetched.downloaded):
        digest = _sha256(folder / path)
        if digest is None:
            found.append(f"{name}: {path} is listed but was not downloaded")
        elif digest != fetched.digests[path]:
            found.append(f"{name}: {path} differs from its recorded SHA-256")
    return found


def place(fetched: Fetched, root: Path) -> tuple[int, list[str]]:
    """Copy each placed file that is not already in place; return the count and stale files."""
    pinned = fetched.pinned
    copied = 0
    for path, digest in fetched.digests.items():
        target = pinned.target(path, root)
        if target is None or _sha256(target) == digest:
            continue
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(pinned.mirror(root) / path, target)
        copied += 1
    stale: list[str] = []
    for folder, destination in pinned.places.items():
        prefix = f"{folder}/"
        expected = {p.removeprefix(prefix) for p in fetched.digests if p.startswith(prefix)}
        present = {p for p in _files_under(root / destination) if pinned.takes(prefix + p)}
        stale += [f"{destination}/{path}" for path in sorted(present - expected)]
    return copied, stale


def main(argv: list[str] | None = None, snapshot: Callable[..., str] = snapshot_download) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--root", type=Path, default=BACKEND_DIR)
    parser.add_argument(
        "--experiments", action="store_true", help="also fetch the study's experiment data"
    )
    args = parser.parse_args(argv)
    pinned = [p for p in load_lock(args.root) if args.experiments or not p.experiments]
    fetched = [fetch(each, args.root, snapshot) for each in pinned]
    found = [problem for item in fetched for problem in problems(item, args.root)]
    if found:
        _print(found, f"refused: {len(found)} problem(s), and nothing was copied")
        return 1
    stale: list[str] = []
    for item in fetched:
        copied, lacking = place(item, args.root)
        stale += lacking
        print(
            f"{item.pinned.repo} at {item.pinned.revision[:12]}: {len(item.digests)} files, "
            f"{len(item.downloaded)} downloaded, {copied} copied into place"
        )
    if not args.experiments:
        print("experiment data not fetched; --experiments fetches it")
    if stale:
        _print(
            stale, f"{len(stale)} file(s) in place are not in the pinned datasets; left as they are"
        )
        return 1
    return 0


def _sha256(path: Path) -> str | None:
    if not path.is_file():
        return None
    with path.open("rb") as file:
        return hashlib.file_digest(file, "sha256").hexdigest()


def _files_under(folder: Path) -> set[str]:
    if not folder.is_dir():
        return set()
    return {
        path.relative_to(folder).as_posix()
        for path in folder.rglob("*")
        if path.is_file() and path.name not in DESKTOP_JUNK
    }


def _print(lines: list[str], summary: str) -> None:
    for line in lines[:25]:
        print(f"  {line}")
    print(summary)


if __name__ == "__main__":
    raise SystemExit(main())
