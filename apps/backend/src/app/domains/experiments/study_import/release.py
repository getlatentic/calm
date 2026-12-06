"""The published study this code imports: the two experiment datasets as the lock pins them.

``scripts/seeds/fetch_datasets.py --experiments`` puts both datasets in the mirror,
``dataset/hub/<name>/``, and checks every file against its ``PROVENANCE.json``. The import
reads them there, after checking that each ``PROVENANCE.json`` is the one the lock pins, so a
study is imported from the pinned release or not at all. The importer is pinned too, by a
digest of its own source, so a host can tell a study imported by older code from one imported
by this.
"""

from __future__ import annotations

import hashlib
from pathlib import Path

from app.config import BACKEND_DIR
from app.domains.experiments.study_import.dataset import LESSON_PLANS, RATINGS, DatasetMismatchError
from app.infra.datasets import MIRROR, PROVENANCE, Pinned, load_lock

FETCH = "PYTHONPATH=. uv run python scripts/seeds/fetch_datasets.py --experiments"


class StudyDataMissingError(DatasetMismatchError):
    """The experiment data has not been fetched."""


def release(root: Path = BACKEND_DIR) -> tuple[Pinned, ...]:
    """The lock's pins of the two datasets the study is imported from."""
    pinned = {each.name: each for each in load_lock(root)}
    return (pinned[LESSON_PLANS], pinned[RATINGS])


def release_record(pins: tuple[Pinned, ...]) -> dict[str, dict[str, str]]:
    """The pins as an import records them."""
    return {
        each.name: {"revision": each.revision, "provenance_sha256": each.provenance_sha256}
        for each in pins
    }


def importer_digest() -> str:
    """The SHA-256 of the importer's source files, in name order."""
    digest = hashlib.sha256()
    for path in sorted(Path(__file__).parent.glob("*.py")):
        digest.update(path.name.encode())
        digest.update(path.read_bytes())
    return digest.hexdigest()


def check_pinned(folder: Path, pins: tuple[Pinned, ...]) -> Path:
    """The folder, if each dataset in it carries the pinned record; refused otherwise."""
    for pinned in pins:
        provenance = folder / pinned.name / PROVENANCE
        if not provenance.is_file():
            raise StudyDataMissingError(
                f"the experiment data is not fetched ({provenance} is missing); run {FETCH}"
            )
        found = hashlib.sha256(provenance.read_bytes()).hexdigest()
        if found != pinned.provenance_sha256:
            raise DatasetMismatchError(
                f"{pinned.name} is not the pinned release: its {PROVENANCE} is {found[:12]}, "
                f"not {pinned.provenance_sha256[:12]}; run {FETCH}"
            )
    return folder


def fetched_release(root: Path = BACKEND_DIR) -> Path:
    """The mirror, checked to hold the pinned release."""
    return check_pinned(root / MIRROR, release(root))
