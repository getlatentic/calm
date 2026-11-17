"""The project's datasets on the Hugging Face Hub: the pinned commit of each, and where it goes.

``dataset/datasets.lock.json`` pins each dataset to a Hub commit and to the SHA-256 of the
``PROVENANCE.json`` at that commit, which records the SHA-256 of every file. A fetch keeps each
dataset in ``dataset/hub/<name>/``, laid out as on the Hub, and copies the folders the lock
places to where the code reads them. A dataset marked ``experiments`` holds the study's inputs,
runs and ratings: the app runs without it, and only a fetch that asks for it downloads it.
"""

from __future__ import annotations

import fnmatch
import json
import os
from dataclasses import dataclass
from pathlib import Path, PurePosixPath

PROJECT_ROOT = Path(os.getenv("PROJECT_ROOT", Path(__file__).resolve().parents[3]))
LOCK = PurePosixPath("dataset/datasets.lock.json")
MIRROR = PurePosixPath("dataset/hub")
PROVENANCE = "PROVENANCE.json"


@dataclass(frozen=True)
class Pinned:
    repo: str
    revision: str
    provenance_sha256: str
    places: dict[str, str]
    include: tuple[str, ...] = ()
    experiments: bool = False

    @property
    def name(self) -> str:
        return self.repo.rsplit("/", 1)[-1]

    def mirror(self, root: Path) -> Path:
        return root / MIRROR / self.name

    def takes(self, path: str) -> bool:
        return not self.include or any(fnmatch.fnmatchcase(path, pat) for pat in self.include)

    def place_of(self, path: str) -> str | None:
        """The folder of the lock that holds this dataset path: the longest one that contains it."""
        held = [folder for folder in self.places if path.startswith(f"{folder}/")]
        return max(held, key=len, default=None)

    def target(self, path: str, root: Path) -> Path | None:
        """Where a dataset path is copied under the root; ``None`` if it stays in the mirror."""
        folder = self.place_of(path)
        if folder is None:
            return None
        return root / self.places[folder] / path.removeprefix(f"{folder}/")


def load_lock(root: Path = PROJECT_ROOT) -> list[Pinned]:
    entries = json.loads((root / LOCK).read_text(encoding="utf-8"))["datasets"]
    return [
        Pinned(
            repo=entry["repo"],
            revision=entry["revision"],
            provenance_sha256=entry["provenance_sha256"],
            places=dict(entry.get("places", {})),
            include=tuple(entry.get("include", ())),
            experiments=bool(entry.get("experiments", False)),
        )
        for entry in entries
    ]
