"""What goes into each of the four datasets, and where it comes from.

A dataset is a list of sources. Each source names a repository, the revision to read, a
path inside it, where that path lands in the published tree, and which files under it are
left out. Every source is in the private study record: its own transcripts and rating
workbooks, and under ``sources/`` the files the code repository committed for release, laid
out as they land. Files are read from git objects at the named revision, never from a working
tree: an uncommitted edit cannot reach a release, and neither can an ignored scratch file.
"""

from __future__ import annotations

from collections.abc import Callable
from dataclasses import dataclass, field
from functools import partial
from pathlib import Path


@dataclass(frozen=True)
class Repository:
    name: str
    root: Path


STUDY = Repository(
    "thesis-dataset", Path.home() / "Documents/Unilag/Masters/Thesis/Dataset/private/study-record"
)

#: The files the code repository committed for release, as ``sources/<dataset>/<landing>``.
SOURCES = "sources"

#: The study record's own experiment files. Its workbook is the only one released: the
#: snapshot taken beside the rating code predates the close of rating. Results are reported
#: in the dissertation, so no analysis output is released.
STUDY_RECORD = "experiments"
COMPLETE_RATINGS = "2026-09-13-ratings.xlsx"
RATER_GUIDE = "Research_Assistant_Guide_Mathematics_Revision_Evaluation.docx"
PILOT_SHEETS = "t3-w05-rater-worksheets-C0-C3.pdf"

#: Each puts the original photograph beside its transcription, to check one against the
#: other. They are the only photographs in any source; every other render is typeset.
PHOTOGRAPHS = frozenset({"_render/comparison-figures.png", "_render/comparison-student-01.png"})


def _everything(relative: str) -> bool:
    return True


@dataclass(frozen=True)
class Source:
    repo: Repository
    revision: str
    path: str
    lands: str
    keep: Callable[[str], bool] = field(default=_everything)


@dataclass(frozen=True)
class Dataset:
    name: str
    sources: tuple[Source, ...]


def datasets() -> tuple[Dataset, ...]:
    study = partial(Source, STUDY, "HEAD")

    def held(dataset: str, *landings: str) -> tuple[Source, ...]:
        return tuple(study(f"{SOURCES}/{dataset}/{lands}", lands) for lands in landings)

    curriculum = "ng-jss1-math-curriculum"
    linkage = "ng-jss1-math-textbook-linkage"
    plans = "ng-jss1-math-lesson-plans"
    ratings = "ng-jss1-math-alignment-ratings"
    return (
        Dataset(curriculum, held(curriculum, "curriculum", "scheme-of-work")),
        Dataset(linkage, held(linkage, "textbook", "linkage")),
        Dataset(
            plans,
            (
                *held(
                    plans,
                    "lessons",
                    "notes",
                    "coding/student_work.json",
                    "coding/note_headings.json",
                    "coding/selection_set.json",
                ),
                study("transcripts", "transcripts", keep=lambda rel: rel not in PHOTOGRAPHS),
            ),
        ),
        Dataset(
            ratings,
            (
                *held(
                    ratings,
                    "inputs/eval_set.json",
                    "inputs/frozen",
                    "inputs/p1/eval_set.json",
                    "runs/h1",
                    "runs/h1-wire",
                    "runs/h2",
                    "ratings/delivered",
                    "ratings/allocation",
                ),
                study(
                    f"{STUDY_RECORD}/{COMPLETE_RATINGS}", f"ratings/workbooks/{COMPLETE_RATINGS}"
                ),
                study(f"{STUDY_RECORD}/{RATER_GUIDE}", f"ratings/instrument/{RATER_GUIDE}"),
                study(f"{STUDY_RECORD}/{PILOT_SHEETS}", f"ratings/instrument/pilot/{PILOT_SHEETS}"),
            ),
        ),
    )
