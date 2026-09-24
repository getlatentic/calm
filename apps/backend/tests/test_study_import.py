"""The published study imported: read back as content, concluded, and as Part 1 read it."""

from __future__ import annotations

import hashlib
import json
import shutil
from pathlib import Path

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.concluded_record import is_concluded
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.artefacts.types.post_class_review_pack.application.request.lesson_note_input import (  # noqa: E501
    with_lesson_note,
)
from app.domains.content.domain.types import ContentType
from app.domains.content.infrastructure.records import SqlAlchemyContentRecords
from app.domains.experiments.infrastructure.models import (
    ExperimentConditionRun,
    ExperimentExecution,
    ExperimentFocalCase,
)
from app.domains.school.models.core import GradeLevel, Subject
from app.domains.school.models.structure import Course
from app.shared.concluded import ConcludedLessonError
from experiments.h1_condition_eval.dataset import EVAL_SET_PATH
from experiments.h1_condition_eval.note_editorial import CLEAN_DIR
from experiments.study_import.dataset import LESSON_PLANS, RATINGS, ReleasedStudy
from experiments.study_import.importer import AlreadyImportedError, import_study
from tests.part_1_input import CONDITIONS, part_1_inputs, part_1_request

PART_1 = Path("experiments/h1_condition_eval/runs/c0c3-prism-objective/run.json")
PART_2 = Path("experiments/h2_personalisation_eval/runs/h2-deepseek-clean/run.json")


def _provenance(root: Path) -> None:
    files = [
        {"path": str(p.relative_to(root)), "sha256": hashlib.sha256(p.read_bytes()).hexdigest()}
        for p in sorted(root.rglob("*"))
        if p.is_file()
    ]
    (root / "PROVENANCE.json").write_text(json.dumps({"files": files}))


@pytest.fixture
def release(tmp_path: Path) -> ReleasedStudy:
    """The study's files as the two datasets publish them, from the repository's copies."""
    shutil.copytree(CLEAN_DIR, tmp_path / LESSON_PLANS / "notes")
    ratings = tmp_path / RATINGS
    for source, target in (
        (EVAL_SET_PATH, "inputs/eval_set.json"),
        (PART_1, "runs/h1/c0c3-prism-objective/run.json"),
        (PART_2, "runs/h2/h2-deepseek-clean/run.json"),
    ):
        (ratings / target).parent.mkdir(parents=True, exist_ok=True)
        shutil.copy(source, ratings / target)
    _provenance(tmp_path / LESSON_PLANS)
    _provenance(ratings)
    return ReleasedStudy(tmp_path)


async def _curriculum(db: AsyncSession) -> None:
    grade, subject = (
        GradeLevel(name="JSS1", sequence=1),
        Subject(name="Mathematics", code="MATH", category="Science"),
    )
    db.add_all([grade, subject])
    await db.flush()
    db.add(Course(name="JSS1 Mathematics", subject_id=subject.id, grade_level_id=grade.id))
    await db.flush()


async def _count(db: AsyncSession, model: type, *where: object) -> int:
    return int(await db.scalar(select(func.count()).select_from(model).where(*where)) or 0)


@pytest.mark.asyncio
async def test_the_study_is_imported_whole_and_once(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)

    report = await import_study(db, release)

    assert (report.lessons, report.lesson_notes, report.learners) == (6, 6, 9)
    assert (report.part_1_notes, report.part_2_notes) == (72, 52)
    assert await _count(db, ExperimentExecution, ExperimentExecution.hypothesis == "H1") == 18
    assert await _count(db, ExperimentFocalCase) == 26
    assert await _count(db, ExperimentConditionRun) == 72 + 52
    with pytest.raises(AlreadyImportedError):
        await import_study(db, release)


@pytest.mark.asyncio
async def test_an_imported_lesson_is_the_teachers_content_concluded_and_read_only(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    await import_study(db, release)

    content = await SqlAlchemyContentRecords().find(
        db, plan_version_id="LPV-STUDY-t3-w05", type=None, level=None, student_id=None
    )

    assert {(r.type, r.provenance.get("origin"), r.read_only) for r in content} == {
        (ContentType.LESSON_PLAN, "study_record", True),
        (ContentType.LESSON_NOTE, "study_record", True),
    }
    assert await is_concluded(db, "LPV-STUDY-t3-w05")
    note = (
        await db.execute(select(Artefact).where(Artefact.artefact_id == "AT-STUDY-t3-w05-note"))
    ).scalar_one()
    note.manifest = {"sections": []}
    with pytest.raises(ConcludedLessonError):
        await db.flush()


@pytest.mark.asyncio
async def test_the_study_runs_keep_the_pipeline_each_note_was_written_by(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    await import_study(db, release)

    rows = (
        await db.execute(
            select(Artefact.scope, Artefact.student_id, Artefact.artefact_refs).where(
                Artefact.experiment_condition_run_id.is_not(None)
            )
        )
    ).all()
    by = {(scope, refs["study"]["condition"], refs["pipeline"]) for scope, _, refs in rows}

    assert by == {
        *(("class_level", c, "2026-08-25") for c in ("C0", "C1", "C2", "C3")),
        ("learner_level", "P0", "2026-08-25"),
        ("learner_level", "P1", "2026-09-02"),
    }
    assert {student for scope, student, _ in rows if scope == "learner_level"} == {
        f"ST-STUDY-0{n}" for n in range(1, 10)
    }


@pytest.mark.asyncio
async def test_a_lesson_read_back_from_the_database_is_the_input_part_1_read(
    db: AsyncSession, release: ReleasedStudy
) -> None:
    await _curriculum(db)
    await import_study(db, release)
    part_1 = part_1_inputs()

    for lesson in part_1:
        plan = await db.scalar(
            select(PlanVersion.session_plan).where(PlanVersion.version_id == f"LPV-STUDY-{lesson}")
        )
        note = await db.scalar(
            select(Artefact.manifest).where(Artefact.artefact_id == f"AT-STUDY-{lesson}-note")
        )
        rebuilt = with_lesson_note(plan, {s["step_id"]: s["body"] for s in note["sections"]})
        for condition in CONDITIONS:
            assert part_1_request(rebuilt, condition) == part_1_request(
                part_1[lesson], condition
            ), lesson
