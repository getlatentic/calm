"""Download the seed corpus from the Hugging Face Hub at its pinned versions, checking every file.

    PYTHONPATH=. uv run python scripts/fetch_datasets.py [--root DIR] [--lock FILE]

The curriculum, scheme of work, textbook and objective linkage that the seed chain reads are
published as two datasets, and ``dataset/datasets.lock.json`` pins each to a Hub commit. The
raters' delivered documents come from the ratings dataset the same way. Every dataset is fetched
and checked before anything is written: a file whose bytes differ from the SHA-256 its
``PROVENANCE.json`` records, or a file the lock gives no place, refuses the whole fetch. A file
already in place whose SHA-256 matches the provenance is not downloaded again. A file in place
that the dataset does not have is reported and left for a person to remove.

A lock entry names the folders it places by their path in the dataset, and may carry ``include``:
the patterns of the files it takes. Only those are downloaded, checked and placed.

``--lock`` names another lock file, relative to the root. The lesson plans and the study's
coding inputs that the experiments read have their own, ``dataset/experiment-datasets.lock.json``,
so that a deployed server never downloads them.
"""

from __future__ import annotations

import argparse
import fnmatch
import glob
import hashlib
import json
import os
import shutil
import tempfile
from collections.abc import Callable, Iterable
from dataclasses import dataclass
from pathlib import Path, PurePosixPath

from huggingface_hub import snapshot_download

PROJECT_ROOT = Path(os.getenv("PROJECT_ROOT", Path(__file__).resolve().parents[3]))
LOCK = PurePosixPath("dataset/datasets.lock.json")

PROVENANCE = "PROVENANCE.json"

#: Finder writes this into any folder it shows; it is never part of a dataset.
DESKTOP_JUNK = frozenset({".DS_Store"})


@dataclass(frozen=True)
class Pinned:
    repo: str
    revision: str
    places: dict[str, str]
    include: tuple[str, ...] = ()

    def takes(self, path: str) -> bool:
        return not self.include or any(fnmatch.fnmatchcase(path, pat) for pat in self.include)

    def place_of(self, path: str) -> str | None:
        """The folder of the lock that holds this dataset path: the longest one that contains it."""
        held = [folder for folder in self.places if path.startswith(f"{folder}/")]
        return max(held, key=len, default=None)

    def target(self, path: str, root: Path) -> Path | None:
        """Where a dataset path lands under the root; ``None`` if the lock gives it no place."""
        folder = self.place_of(path)
        if folder is None:
            return None
        return root / self.places[folder] / path.removeprefix(f"{folder}/")


@dataclass(frozen=True)
class Fetched:
    pinned: Pinned
    folder: Path
    digests: dict[str, str]
    #: The files already in place with the recorded bytes, which the fetch does not download.
    current: frozenset[str] = frozenset()

    @property
    def downloaded(self) -> dict[str, str]:
        return {p: d for p, d in self.digests.items() if p not in self.current}


def load_lock(root: Path, lock: PurePosixPath = LOCK) -> list[Pinned]:
    entries = json.loads((root / lock).read_text(encoding="utf-8"))["datasets"]
    return [
        Pinned(
            entry["repo"], entry["revision"], dict(entry["places"]), tuple(entry.get("include", ()))
        )
        for entry in entries
    ]


def fetch(pinned: Pinned, into: Path, root: Path, snapshot: Callable[..., str]) -> Fetched:
    """Download the provenance, then only the files not in place with their recorded bytes."""
    folder = into / pinned.repo.replace("/", "--")

    def download(patterns: list[str]) -> None:
        snapshot(
            repo_id=pinned.repo,
            repo_type="dataset",
            revision=pinned.revision,
            local_dir=str(folder),
            allow_patterns=patterns,
        )

    download([PROVENANCE])
    record = json.loads((folder / PROVENANCE).read_text(encoding="utf-8"))
    digests = {e["path"]: e["sha256"] for e in record["files"] if pinned.takes(e["path"])}
    current = frozenset(p for p, digest in digests.items() if _in_place(pinned, p, digest, root))
    wanted = sorted(digests.keys() - current)
    if wanted:
        download([glob.escape(path) for path in wanted])
    return Fetched(pinned, folder, digests, current)


def problems(fetched: Fetched, lock: PurePosixPath = LOCK) -> list[str]:
    """Everything that makes a fetched dataset unfit to place."""
    name = fetched.pinned.repo
    unplaced = sorted(
        _top_folders(p for p in fetched.digests if fetched.pinned.place_of(p) is None)
    )
    found = [f"{name}: {folder} has no place in {lock}" for folder in unplaced]
    for path, digest in sorted(fetched.downloaded.items()):
        file = fetched.folder / path
        if not file.is_file():
            found.append(f"{name}: {path} is listed but was not downloaded")
        elif hashlib.sha256(file.read_bytes()).hexdigest() != digest:
            found.append(f"{name}: {path} differs from its recorded SHA-256")
    return found


def place(fetched: Fetched, root: Path) -> list[str]:
    """Write each downloaded file where the lock places it; return the files in place it lacks."""
    pinned = fetched.pinned
    for path in fetched.downloaded:
        target = pinned.target(path, root)
        assert target is not None
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(fetched.folder / path, target)
    stale: list[str] = []
    for folder, destination in pinned.places.items():
        prefix = f"{folder}/"
        expected = {p.removeprefix(prefix) for p in fetched.digests if p.startswith(prefix)}
        present = {p for p in _files_under(root / destination) if pinned.takes(prefix + p)}
        stale += [f"{destination}/{path}" for path in sorted(present - expected)]
    return stale


def main(argv: list[str] | None = None, snapshot: Callable[..., str] = snapshot_download) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("--root", type=Path, default=PROJECT_ROOT)
    parser.add_argument("--lock", type=PurePosixPath, default=LOCK)
    args = parser.parse_args(argv)
    with tempfile.TemporaryDirectory() as scratch:
        fetched = [
            fetch(pinned, Path(scratch), args.root, snapshot)
            for pinned in load_lock(args.root, args.lock)
        ]
        found = [problem for item in fetched for problem in problems(item, args.lock)]
        if found:
            _print(found, f"refused: {len(found)} problem(s), and nothing was written")
            return 1
        stale: list[str] = []
        for item in fetched:
            stale += place(item, args.root)
            print(
                f"{item.pinned.repo} at {item.pinned.revision[:12]}: "
                f"{len(item.digests)} files, {len(item.downloaded)} downloaded"
            )
    if stale:
        _print(
            stale, f"{len(stale)} file(s) in place are not in the pinned datasets; left as they are"
        )
        return 1
    return 0


def _top_folders(paths: Iterable[str]) -> set[str]:
    return {PurePosixPath(path).parts[0] for path in paths}


def _in_place(pinned: Pinned, path: str, digest: str, root: Path) -> bool:
    target = pinned.target(path, root)
    return (
        target is not None
        and target.is_file()
        and hashlib.sha256(target.read_bytes()).hexdigest() == digest
    )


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
