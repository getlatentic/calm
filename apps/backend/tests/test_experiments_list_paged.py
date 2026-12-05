"""The experiments dashboard list filters and searches in the database, so each page is right.

Two schools, each with a teacher's workspace; three experiments: one run under H1, one never run,
one whose H2 run failed. Foreign keys are off so only the rows the list reads are seeded.
"""

from __future__ import annotations

import uuid
from datetime import timedelta

import pytest
import pytest_asyncio
from calm_study.design.types import ExecutionStatus, ExperimentLifecycleStatus, Hypothesis
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.domains.experiments.application.filters import ExperimentListFilters
from app.domains.experiments.infrastructure.models import Experiment, ExperimentExecution
from app.domains.experiments.infrastructure.repository import ExperimentRepository
from app.domains.school.models.structure import Class, School
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import LessonPeriod, TeacherWorkspace
from app.domains.users.models import User
from app.shared.paging import FIRST_PAGE, PageRequest
from app.shared.time import utc_now

pytestmark = pytest.mark.asyncio


async def _workspace(db: AsyncSession, *, school: str, teacher: str) -> tuple[uuid.UUID, uuid.UUID]:
    school_row = School(name=f"{school} School", code=school)
    teacher_row = User(
        auth_id=f"code|{teacher}", email=f"{teacher}@x.test", full_name=teacher, role="teacher"
    )
    db.add_all([school_row, teacher_row])
    await db.flush()
    classroom = Class(name=f"{school} JSS1", school_id=school_row.id, grade_level_id=uuid.uuid4())
    db.add(classroom)
    await db.flush()
    offering = TermClassSubject(
        course_id=uuid.uuid4(), class_id=classroom.id, term="First", year="2026"
    )
    db.add(offering)
    await db.flush()
    workspace = TeacherWorkspace(
        teacher_id=teacher_row.id, term_class_subject_id=offering.id, is_primary=True, assigned=True
    )
    db.add(workspace)
    await db.flush()
    return school_row.id, workspace.id


async def _experiment(
    db: AsyncSession, code: str, workspace_id: uuid.UUID, *, lesson: str, age_days: int
) -> Experiment:
    period = LessonPeriod(scheme_of_work_id=uuid.uuid4(), period_number=1, title=lesson)
    db.add(period)
    await db.flush()
    experiment = Experiment(
        experiment_id=f"EXP-{code}",
        experiment_code=code,
        investigation_db_id=uuid.uuid4(),
        teacher_workspace_id=workspace_id,
        lesson_period_id=period.id,
        lifecycle_status=ExperimentLifecycleStatus.ACTIVE,
        is_sandbox=False,
        created_at=utc_now() - timedelta(days=age_days),
    )
    db.add(experiment)
    await db.flush()
    return experiment


def _run(
    experiment: Experiment, hypothesis: Hypothesis, status: ExecutionStatus
) -> ExperimentExecution:
    return ExperimentExecution(
        execution_id=f"EXE-{experiment.experiment_code}",
        experiment_db_id=experiment.id,
        hypothesis=hypothesis.value,
        attempt_number=1,
        status=status,
        delivery_count=0,
    )


@pytest_asyncio.fixture
async def seeded(db: AsyncSession) -> uuid.UUID:
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    school_a, ada = await _workspace(db, school="A", teacher="Ada Obi")
    _, bola = await _workspace(db, school="B", teacher="Bola Ade")
    newest = await _experiment(db, "E-NEW", ada, lesson="Fractions", age_days=0)
    await _experiment(db, "E-UNRUN", bola, lesson="Algebra", age_days=1)
    oldest = await _experiment(db, "E-OLD", ada, lesson="Decimals", age_days=2)
    db.add_all(
        [
            _run(newest, Hypothesis.H1, ExecutionStatus.SUCCEEDED),
            _run(oldest, Hypothesis.H2, ExecutionStatus.FAILED),
        ]
    )
    await db.flush()
    return school_a


async def _codes(
    db: AsyncSession, request: PageRequest = FIRST_PAGE, **filters: object
) -> list[str]:
    page, _ = await ExperimentRepository(db).page_of_experiments(
        filters=ExperimentListFilters.model_validate(filters), request=request
    )
    return [experiment.experiment_code for experiment in page]


async def test_a_school_narrows_the_list_in_the_query(db: AsyncSession, seeded: uuid.UUID) -> None:
    assert await _codes(db, school_id=seeded) == ["E-NEW", "E-OLD"]


async def test_the_search_finds_a_lesson_or_a_teacher(db: AsyncSession, seeded: uuid.UUID) -> None:
    assert await _codes(db, query="fraction") == ["E-NEW"]
    assert await _codes(db, query="bola") == ["E-UNRUN"]
    assert await _codes(db, query="100%") == []


async def test_the_search_finds_the_term_a_workspace_name_carries(
    db: AsyncSession, seeded: uuid.UUID
) -> None:
    assert sorted(await _codes(db, query="first")) == ["E-NEW", "E-OLD", "E-UNRUN"]
    assert await _codes(db, query="second") == []


async def test_a_hypothesis_keeps_experiments_not_yet_run_but_a_status_does_not(
    db: AsyncSession, seeded: uuid.UUID
) -> None:
    assert await _codes(db, hypothesis=Hypothesis.H1) == ["E-NEW", "E-UNRUN"]
    assert await _codes(db, status="failed") == ["E-OLD"]


async def test_the_list_comes_newest_first_a_page_at_a_time(
    db: AsyncSession, seeded: uuid.UUID
) -> None:
    second, total = await ExperimentRepository(db).page_of_experiments(
        filters=ExperimentListFilters(), request=PageRequest(page=2, page_size=2)
    )

    assert await _codes(db, PageRequest(page=1, page_size=2)) == ["E-NEW", "E-UNRUN"]
    assert ([experiment.experiment_code for experiment in second], total) == (["E-OLD"], 3)
