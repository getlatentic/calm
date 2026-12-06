"""The study is brought in as the code pins it: once, then left alone until the pin changes."""

from __future__ import annotations

import hashlib
from pathlib import Path

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.assessments.models import StudyClassworkScript
from app.domains.experiments.infrastructure.models import ExperimentConditionRun
from app.domains.experiments.infrastructure.study_import_models import StudyImport
from app.domains.experiments.study_import.dataset import LESSON_PLANS, RATINGS, DatasetMismatchError
from app.domains.experiments.study_import.lessons import plan_version_id
from app.domains.experiments.study_import.release import StudyDataMissingError, check_pinned
from app.domains.learners.models import LearnerProfile
from app.domains.teaching.infrastructure.study_results_repository import StudyResultsRepository
from app.domains.teaching.models import LessonPeriod, SchemeOfWork
from app.infra.datasets import Pinned
from migrations.data import msc_study_import
from migrations.data.msc_study_import import bring_in_the_study
from tests.fetched_data import skip_module_without_fetched_inputs
from tests.study_release import seed_curriculum, write_release

skip_module_without_fetched_inputs()


def _pins(root: Path) -> tuple[Pinned, ...]:
    """Pins for a folder, as the lock pins the real release."""
    return tuple(
        Pinned(
            f"owner/{name}",
            revision="0" * 40,
            provenance_sha256=hashlib.sha256(
                (root / name / "PROVENANCE.json").read_bytes()
            ).hexdigest(),
            places={},
        )
        for name in (LESSON_PLANS, RATINGS)
    )


def _never() -> Path:
    raise AssertionError("the release was fetched for a database already up to date")


async def _runs(db: AsyncSession) -> int:
    return int(await db.scalar(select(func.count()).select_from(ExperimentConditionRun)) or 0)


@pytest.mark.asyncio
async def test_the_study_is_brought_in_once_and_then_left_alone(
    db: AsyncSession, tmp_path: Path
) -> None:
    await seed_curriculum(db)
    root = write_release(tmp_path)

    first = await bring_in_the_study(db, lambda: root)
    second = await bring_in_the_study(db, _never)

    assert (first.action, second.action) == ("imported", "up to date")
    assert await _runs(db) == 72 + 52
    record = await db.scalar(select(StudyImport))
    assert record is not None and set(record.release) == {LESSON_PLANS, RATINGS}


@pytest.mark.asyncio
async def test_a_study_imported_by_other_code_is_replaced_whole(
    db: AsyncSession, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    await seed_curriculum(db)
    root = write_release(tmp_path)
    await bring_in_the_study(db, lambda: root)
    monkeypatch.setattr(msc_study_import, "importer_digest", lambda: "a corrected importer")

    again = await bring_in_the_study(db, lambda: root)

    assert again.action == "replaced"
    assert await _runs(db) == 72 + 52
    record = await db.scalar(select(StudyImport))
    assert record is not None and record.importer == "a corrected importer"


def test_a_copy_that_is_not_the_pinned_release_is_refused(tmp_path: Path) -> None:
    root = write_release(tmp_path)
    pins = _pins(root)
    assert check_pinned(root, pins) == root

    (root / RATINGS / "PROVENANCE.json").write_text('{"files": []}', encoding="utf-8")

    with pytest.raises(DatasetMismatchError, match="is not the pinned release"):
        check_pinned(root, pins)


def test_a_release_that_was_not_fetched_is_reported_as_missing(tmp_path: Path) -> None:
    pins = _pins(write_release(tmp_path / "release"))

    with pytest.raises(StudyDataMissingError, match="--experiments"):
        check_pinned(tmp_path / "empty", pins)


async def _a_teacher_lesson(db: AsyncSession, study_version: str, version: str) -> None:
    """A teacher's own approved lesson, in a new week of the study lesson's workspace."""
    offering = await db.scalar(
        select(SchemeOfWork.term_class_subject_id)
        .join(LessonPeriod, LessonPeriod.scheme_of_work_id == SchemeOfWork.id)
        .join(LessonPlan, LessonPlan.lesson_period_id == LessonPeriod.id)
        .join(PlanVersion, PlanVersion.plan_id == LessonPlan.plan_id)
        .where(PlanVersion.version_id == study_version)
    )
    week = SchemeOfWork(term_class_subject_id=offering, week_number=40, title="Own")
    db.add(week)
    await db.flush()
    period = LessonPeriod(scheme_of_work_id=week.id, period_number=1)
    db.add(period)
    await db.flush()
    db.add(
        LessonPlan(
            plan_id="LP-teacher",
            lesson_period_id=period.id,
            title="Own lesson",
            subject="Mathematics",
            track="General",
            grade="JSS1",
        )
    )
    await db.flush()
    db.add(
        PlanVersion(
            version_id=version, plan_id="LP-teacher", source_type="generated", session_plan={}
        )
    )
    await db.flush()


@pytest.mark.asyncio
async def test_a_replaced_study_keeps_the_learners_a_teacher_s_copied_classwork_names(
    db: AsyncSession, tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    await seed_curriculum(db)
    root = write_release(tmp_path)
    await bring_in_the_study(db, lambda: root)
    study = plan_version_id("t2-w09")
    await _a_teacher_lesson(db, study, "LPV-teacher-copy")
    copied = await StudyResultsRepository().copy(db, study, "LPV-teacher-copy")
    await db.commit()
    monkeypatch.setattr(msc_study_import, "importer_digest", lambda: "a corrected importer")

    again = await bring_in_the_study(db, lambda: root)

    assert copied > 0 and again.action == "replaced"
    names = select(StudyClassworkScript.student_id).where(
        StudyClassworkScript.plan_version_id == "LPV-teacher-copy"
    )
    learners = select(func.count()).select_from(LearnerProfile)
    assert await db.scalar(select(func.count()).select_from(names.subquery())) == copied
    assert await db.scalar(learners.where(LearnerProfile.student_id.in_(names))) == copied
