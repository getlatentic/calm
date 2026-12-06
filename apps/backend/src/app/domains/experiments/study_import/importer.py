"""Import the released study in one transaction, then conclude it: all of it, or none."""

from __future__ import annotations

from collections import defaultdict
from dataclasses import dataclass
from typing import Any

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.assessments.models import StudyClassworkAnswer, StudyClassworkScript
from app.domains.evaluation.infrastructure.study_rating_models import (
    StudyComparativeJudgement,
    StudyCriterionScore,
    StudyRatingDocument,
)
from app.domains.experiments.domain.study_release import STUDY_INVESTIGATION_ID
from app.domains.experiments.infrastructure.models import Experiment, Investigation
from app.domains.experiments.infrastructure.study_import_models import StudyImport
from app.domains.experiments.infrastructure.study_transcript_models import StudyTranscript
from app.domains.experiments.study_import.classwork import classwork_rows
from app.domains.experiments.study_import.dataset import ReleasedStudy, StudyLesson
from app.domains.experiments.study_import.lessons import (
    ImportedLesson,
    learner_id,
    learner_rows,
    lesson_note_row,
    plan_rows,
    plan_version_id,
)
from app.domains.experiments.study_import.raters import Raters, rater_rows
from app.domains.experiments.study_import.ratings import (
    ObjectiveNames,
    part_1_scores,
    part_2_judgements,
    part_2_notes,
    rating_documents,
)
from app.domains.experiments.study_import.runs import (
    Staged,
    experiment_row,
    investigation_row,
    part_1_rows,
    part_2_rows,
)
from app.domains.experiments.study_import.school import place_lessons, study_class
from app.domains.experiments.study_import.transcript_rows import transcript_rows
from app.domains.experiments.study_import.withdraw import withdraw_study
from app.domains.learners.models import LearnerProfile
from app.shared.time import utc_now


def zip_stages(*runs: Staged) -> list[list[Any]]:
    """The runs' rows, stage by stage: every run's parents, then every run's runs, then notes."""
    return [sum((list(run.stages[index]) for run in runs), []) for index in range(3)]


class AlreadyImportedError(RuntimeError):
    """The study is in the database already; a concluded study is never imported twice."""


@dataclass(frozen=True)
class ImportReport:
    lessons: int
    lesson_notes: int
    learners: int
    part_1_notes: int
    part_2_notes: int
    part_1_scores: int
    part_2_judgements: int
    classwork_scripts: int
    transcripts: int
    rating_documents: int
    closing_comments: int
    raters: int


async def _kept_learners(db: AsyncSession, pseudonyms: set[str]) -> set[str]:
    """The learners a withdrawal kept, because a teacher's copy of the classwork names them."""
    ids = {learner_id(pseudonym): pseudonym for pseudonym in pseudonyms}
    found = await db.scalars(
        select(LearnerProfile.student_id).where(LearnerProfile.student_id.in_(ids))
    )
    return {ids[student_id] for student_id in found}


async def import_study(
    db: AsyncSession,
    study: ReleasedStudy,
    *,
    commit: bool = True,
    replace: bool = False,
    record: StudyImport | None = None,
) -> ImportReport:
    """Write the study, conclude every lesson in it, and commit.

    With ``commit=False`` it writes it all and rolls it back, so a dry run exercises exactly
    what an import does.

    ``replace`` first withdraws a study already imported, in the same transaction, so a
    corrected import takes its place whole or not at all. ``record`` says which release and
    importer wrote it.
    """
    await _make_room(db, replace=replace)
    lessons = await _lesson_rows(db, study)
    runs = _run_rows(study, lessons.imported)
    ratings = _rating_rows(study, lessons.lessons)
    learners = await _new_learners(db, runs.pseudonyms)
    for stage in _stages(lessons, runs, ratings, learners, record):
        db.add_all(stage)
        await db.flush()
    await _conclude(db, lessons.imported)
    report = _report(lessons, runs, ratings)
    if commit:
        await db.commit()
    else:
        await db.rollback()
    return report


@dataclass(frozen=True)
class _Lessons:
    """The study's lessons as the database holds them: plans, transcripts and classwork."""

    lessons: list[StudyLesson]
    imported: dict[str, ImportedLesson]
    plans: list[tuple[LessonPlan, PlanVersion]]
    transcripts: list[StudyTranscript]
    classwork: list[tuple[list[object], list[StudyClassworkAnswer]]]


@dataclass(frozen=True)
class _Runs:
    """The investigation, one experiment per lesson, and both parts' condition runs."""

    pseudonyms: set[str]
    investigation: Investigation
    experiments: dict[str, Experiment]
    part_1: Staged
    part_2: Staged


@dataclass(frozen=True)
class _Ratings:
    """The raters and what they returned: Part 1 scores, Part 2 judgements, the documents."""

    raters: Raters
    scores: list[StudyCriterionScore]
    judgements: list[StudyComparativeJudgement]
    returned: list[StudyRatingDocument]


async def _make_room(db: AsyncSession, *, replace: bool) -> None:
    """Withdraw an imported study when replacing it; refuse to import it a second time."""
    if replace:
        await withdraw_study(db)
    if await db.scalar(
        select(Investigation.id).where(Investigation.investigation_id == STUDY_INVESTIGATION_ID)
    ):
        raise AlreadyImportedError(
            f"{STUDY_INVESTIGATION_ID} is already imported; --replace replaces it"
        )


async def _lesson_rows(db: AsyncSession, study: ReleasedStudy) -> _Lessons:
    """Each lesson placed in the school, with its plan, transcripts and marked classwork."""
    lessons = study.lessons()
    places = await place_lessons(db, lessons)
    classwork = [
        classwork_rows(found, plan_version_id(lesson.lesson))
        for lesson in lessons
        if (found := study.classwork(lesson.lesson)) is not None
    ]
    return _Lessons(
        lessons=lessons,
        imported={
            lesson.lesson: ImportedLesson(
                lesson, places[lesson.lesson], plan_version_id(lesson.lesson)
            )
            for lesson in lessons
        },
        plans=[plan_rows(lesson, places[lesson.lesson]) for lesson in lessons],
        transcripts=[
            row
            for lesson in lessons
            for row in transcript_rows(
                study.transcripts(lesson.lesson), plan_version_id(lesson.lesson)
            )
        ],
        classwork=classwork,
    )


def _run_rows(study: ReleasedStudy, imported: dict[str, ImportedLesson]) -> _Runs:
    """The investigation and its experiments, holding the runs of Part 1 and Part 2."""
    part_1, part_2 = study.part_1(), study.part_2()
    learners: dict[str, set[str]] = defaultdict(set)
    for case in part_2["cases"]:
        learners[case["lesson"]].add(case["student"])
    investigation = investigation_row()
    experiments = {
        name: experiment_row(investigation, lesson, sorted(learners[name]))
        for name, lesson in imported.items()
    }
    return _Runs(
        pseudonyms={case["student"] for case in part_2["cases"]},
        investigation=investigation,
        experiments=experiments,
        part_1=part_1_rows(part_1, imported, experiments, part_2["base"]),
        part_2=part_2_rows(part_2, imported, experiments),
    )


def _rating_rows(study: ReleasedStudy, lessons: list[StudyLesson]) -> _Ratings:
    """What each rater returned, read from the documents and keyed to the lessons' objectives."""
    part_1_rated, part_2_rated = study.part_1_ratings(), study.part_2_judgements()
    index = study.document_index()
    raters = rater_rows(row["rater"] for row in index)
    documents = study.returned_documents(
        {row["document"] for row in (*part_1_rated, *part_2_rated)}
    )
    objectives = ObjectiveNames({lesson.lesson: lesson.plan for lesson in lessons})
    return _Ratings(
        raters=raters,
        scores=part_1_scores(part_1_rated, documents, objectives, raters),
        judgements=part_2_judgements(part_2_rated, documents, objectives, raters),
        returned=rating_documents(
            index, part_1_rated, part_2_notes(study.part_2_allocation(), part_2_rated), raters
        ),
    )


async def _new_learners(db: AsyncSession, pseudonyms: set[str]) -> list[LearnerProfile]:
    """The study's learners in its class, less those a withdrawal kept."""
    kept = await _kept_learners(db, pseudonyms)
    klass = await study_class(db)
    return learner_rows(pseudonyms - kept, klass.id)


def _stages(
    lessons: _Lessons,
    runs: _Runs,
    ratings: _Ratings,
    learners: list[LearnerProfile],
    record: StudyImport | None,
) -> list[list[Any]]:
    """Every row, in the order the rows reference each other; each stage is flushed in turn."""
    return [
        [
            *learners,
            runs.investigation,
            *(plan for plan, _ in lessons.plans),
            *ratings.raters.values(),
        ],
        [version for _, version in lessons.plans],
        lessons.transcripts,
        [lesson_note_row(lesson) for lesson in lessons.lessons if lesson.note_sections],
        [row for parents, _ in lessons.classwork for row in parents],
        [answer for _, answers in lessons.classwork for answer in answers],
        list(runs.experiments.values()),
        *zip_stages(runs.part_1, runs.part_2),
        [*ratings.scores, *ratings.judgements, *ratings.returned, *([record] if record else [])],
    ]


async def _conclude(db: AsyncSession, imported: dict[str, ImportedLesson]) -> None:
    """Conclude every imported plan version at one moment."""
    concluded_at = utc_now()
    versions = await db.execute(
        select(PlanVersion).where(
            PlanVersion.version_id.in_([lesson.plan_version_id for lesson in imported.values()])
        )
    )
    for version in versions.scalars():
        version.concluded_at = concluded_at
    await db.flush()


def _report(lessons: _Lessons, runs: _Runs, ratings: _Ratings) -> ImportReport:
    """What the import wrote, counted."""
    return ImportReport(
        lessons=len(lessons.imported),
        lesson_notes=sum(1 for lesson in lessons.lessons if lesson.note_sections),
        learners=len(runs.pseudonyms),
        part_1_notes=len(runs.part_1.notes),
        part_2_notes=len(runs.part_2.notes),
        part_1_scores=len(ratings.scores),
        part_2_judgements=len(ratings.judgements),
        rating_documents=len(ratings.returned),
        raters=len(ratings.raters),
        closing_comments=sum(1 for document in ratings.returned if document.closing_comment),
        transcripts=len(lessons.transcripts),
        classwork_scripts=sum(
            isinstance(row, StudyClassworkScript)
            for parents, _ in lessons.classwork
            for row in parents
        ),
    )
