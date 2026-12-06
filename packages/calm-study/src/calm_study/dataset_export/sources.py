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

from calm_study.thesis_folder import thesis_folder


@dataclass(frozen=True)
class Repository:
    name: str
    root: Path


#: The private study record, a git repository inside the thesis folder.
STUDY_RECORD_FOLDER = "Dataset/private/study-record"


def study_record() -> Repository:
    return Repository("thesis-dataset", thesis_folder() / STUDY_RECORD_FOLDER)


CURRICULUM = "ng-jss1-math-curriculum"
TEXTBOOK_LINKAGE = "ng-jss1-math-textbook-linkage"
LESSON_PLANS = "ng-jss1-math-lesson-plans"
ALIGNMENT_RATINGS = "ng-jss1-math-alignment-ratings"
#: The four datasets, in the order they are built.
DATASET_NAMES = (CURRICULUM, TEXTBOOK_LINKAGE, LESSON_PLANS, ALIGNMENT_RATINGS)

#: The files the code repository committed for release, as ``sources/<dataset>/<landing>``.
SOURCES = "sources"

#: The study record's own experiment files. Its workbook is the only one released: the
#: snapshot taken beside the rating code predates the close of rating. Results are reported
#: in the dissertation, so no analysis output is released.
STUDY_RECORD = "experiments"
COMPLETE_RATINGS = "2026-09-13-ratings.xlsx"
RATER_GUIDE = "Research_Assistant_Guide_Mathematics_Revision_Evaluation.docx"
PILOT_SHEETS = "t3-w05-rater-worksheets-C0-C3.pdf"

#: The runs the dissertation reports. The development runs and their reports are kept in the
#: private working-records dataset, not released.
H1_REPORTED_RUN = "runs/h1/c0c3-prism-objective"
H2_REPORTED_RUN = "runs/h2/h2-deepseek-clean"
REPORTED_RUNS = (H1_REPORTED_RUN, H2_REPORTED_RUN)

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
    study = partial(Source, study_record(), "HEAD")

    def held(dataset: str, *landings: str) -> tuple[Source, ...]:
        return tuple(study(f"{SOURCES}/{dataset}/{lands}", lands) for lands in landings)

    curriculum, linkage, plans, ratings = DATASET_NAMES
    return (
        Dataset(curriculum, held(curriculum, "curriculum", "scheme-of-work")),
        Dataset(linkage, held(linkage, "textbook", "linkage", "captions")),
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
                    *REPORTED_RUNS,
                    "runs/h1-wire",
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
