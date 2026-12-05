"""Where the study's inputs and runs are: ``experiments/`` under the folder a run starts in.

The fetched inputs (``scripts/seeds/fetch_datasets.py --experiments``) and every run's folder live
there, one folder per harness, so the package never writes into itself. In this repository
that is ``apps/backend/experiments``, where the commands are run from.
"""

from __future__ import annotations

from pathlib import Path


def study_dir() -> Path:
    return Path.cwd() / "experiments"


def harness_dir(harness: str) -> Path:
    """The folder of one harness's inputs and runs, such as ``h1_condition_eval``."""
    return study_dir() / harness


def textbook_images_dir() -> Path:
    """The textbook's images, fetched with the textbook (``dataset/README.md``)."""
    return Path.cwd() / "dataset" / "processed" / "textbook" / "images"
