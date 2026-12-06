"""Where the study's inputs and runs are: ``research/`` under the folder a run starts in.

The fetched inputs (``scripts/seeds/fetch_datasets.py --experiments``) and every run's folder live
there, one folder per harness, so the package never writes into itself. In this repository
that is ``apps/backend/research``, where the commands are run from.

Every location is a function, read when it is called: a caller that changes folder after
importing the package still reads and writes under the folder it is in.
"""

from __future__ import annotations

from pathlib import Path


def study_dir() -> Path:
    return Path.cwd() / "research"


def harness_dir(harness: str) -> Path:
    """The folder of one harness's inputs and runs, such as ``h1_condition_eval``."""
    return study_dir() / harness


def h1_dir() -> Path:
    return harness_dir("h1_condition_eval")


def h2_dir() -> Path:
    return harness_dir("h2_personalisation_eval")


def human_rating_dir() -> Path:
    return harness_dir("human_rating")


def h1_runs_dir() -> Path:
    return h1_dir() / "runs"


def h2_runs_dir() -> Path:
    return h2_dir() / "runs"


def eval_set_path() -> Path:
    """The frozen Part 1 lessons: each lesson plan, its notes and its classwork."""
    return h1_dir() / "eval_set.json"


def clean_notes_dir() -> Path:
    """The cleaned teacher notes the study generated from (``note_editorial``)."""
    return h1_dir() / "notes-clean"


def textbook_images_dir() -> Path:
    """The textbook's images, fetched with the textbook (``dataset/README.md``)."""
    return Path.cwd() / "dataset" / "processed" / "textbook" / "images"
