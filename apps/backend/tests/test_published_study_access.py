"""Anyone may read the published study's lessons, and only those; writes keep their owners."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator

import pytest
import pytest_asyncio
from calm.specification.types import ArtefactScope, ArtefactType
from calm_study.design.types import InvestigationStatus
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.experiments.application.authorization import ExperimentAuthorization
from app.domains.experiments.application.errors import ExperimentApplicationError
from app.domains.experiments.application.published_study import list_published_lessons
from app.domains.experiments.domain.study_release import STUDY_INVESTIGATION_ID
from app.domains.experiments.infrastructure.models import Experiment, Investigation
from app.domains.experiments.infrastructure.published_study import SqlAlchemyPublishedStudy
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.infrastructure.lesson_places import SqlAlchemyLessonPlaces
from app.domains.teaching.models import TeacherWorkspace
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork
from app.shared.auth import Actor
from app.shared.roles import ROLE_ANONYMOUS

ANONYMOUS = Actor(role=ROLE_ANONYMOUS, auth_id="anonymous")


async def _investigation(db: AsyncSession, investigation_id: str) -> Investigation:
    investigation = Investigation(
        investigation_id=investigation_id,
        investigation_code=f"CODE-{investigation_id}",
        title=investigation_id,
        status=InvestigationStatus.ACTIVE,
    )
    db.add(investigation)
    await db.flush()
    return investigation


async def _lesson(
    db: AsyncSession,
    investigation: Investigation,
    tag: str,
    *,
    term: str,
    week: int,
    sandbox: bool = False,
) -> Experiment:
    offering = TermClassSubject(
        course_id=uuid.uuid4(), class_id=uuid.uuid4(), term=term, year="2024/2025"
    )
    db.add(offering)
    await db.flush()
    workspace = TeacherWorkspace(teacher_id=uuid.uuid4(), term_class_subject_id=offering.id)
    week_row = SchemeOfWork(
        term_class_subject_id=offering.id, week_number=week, title=f"Topic {tag}"
    )
    db.add_all([workspace, week_row])
    await db.flush()
    period = LessonPeriod(scheme_of_work_id=week_row.id, period_number=1, title=f"Lesson {tag}")
    db.add(period)
    await db.flush()
    experiment = Experiment(
        experiment_id=f"EXP-{tag}",
        experiment_code=f"CODE-{tag}",
        investigation_db_id=investigation.id,
        teacher_workspace_id=workspace.id,
        lesson_period_id=period.id,
        plan_version_id=f"LPV-{tag}",
        is_sandbox=sandbox,
    )
    db.add(experiment)
    await db.flush()
    return experiment


def _note(artefact_id: str, plan_version_id: str) -> Artefact:
    return Artefact(
        artefact_id=artefact_id,
        artefact_type=ArtefactType.POST_CLASS_REVIEW_PACK.value,
        scope=ArtefactScope.CLASS_LEVEL.value,
        plan_version_id=plan_version_id,
        manifest={"title": artefact_id},
    )


@pytest_asyncio.fixture
async def study(db: AsyncSession) -> AsyncSession:
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    published = await _investigation(db, STUDY_INVESTIGATION_ID)
    other = await _investigation(db, "INV-OTHER")
    await _lesson(db, published, "t3-w02", term="Third Term", week=2)
    await _lesson(db, published, "t2-w09", term="Second Term", week=9)
    await _lesson(db, published, "sandbox", term="First Term", week=1, sandbox=True)
    await _lesson(db, other, "other", term="First Term", week=3)
    db.add_all([_note("NOTE-t3-w02", "LPV-t3-w02"), _note("NOTE-other", "LPV-other")])
    await db.commit()
    return db


@pytest.mark.asyncio
async def test_the_study_lists_its_own_lessons_in_teaching_order(study: AsyncSession) -> None:
    reader = SqlAlchemyPublishedStudy(study)

    lessons = await list_published_lessons(reader, SqlAlchemyLessonPlaces(study))

    assert [(lesson.experiment_id, lesson.term, lesson.week) for lesson in lessons] == [
        ("EXP-t2-w09", "Second Term", 9),
        ("EXP-t3-w02", "Third Term", 2),
    ]
    assert lessons[0].lesson_title == "Lesson t2-w09"
    assert await reader.experiment_is_published("EXP-t3-w02")
    assert not await reader.experiment_is_published("EXP-other")
    assert not await reader.experiment_is_published("EXP-sandbox")
    assert await reader.lessons_are_published(["LPV-t3-w02", "LPV-t2-w09"])
    assert not await reader.lessons_are_published(["LPV-t3-w02", "LPV-other"])
    assert not await reader.lessons_are_published([])


class _Access:
    def __init__(self, experiments: dict[str, Experiment], published: set[str]) -> None:
        self._experiments = experiments
        self._published = published

    async def get_experiment(self, experiment_id: str) -> Experiment | None:
        return self._experiments.get(experiment_id)

    async def is_workspace_owned_by_teacher(
        self, *, workspace_id: uuid.UUID, teacher_id: uuid.UUID
    ) -> bool:
        return False

    async def experiment_is_published(self, experiment_id: str) -> bool:
        return experiment_id in self._published


@pytest.mark.asyncio
async def test_a_published_experiment_is_readable_but_not_writable_by_anyone() -> None:
    published = Experiment(experiment_id="EXP-P")
    private = Experiment(experiment_id="EXP-X")
    gate = ExperimentAuthorization(_Access({"EXP-P": published, "EXP-X": private}, {"EXP-P"}))

    read = await gate.load_and_authorize_experiment(
        actor=ANONYMOUS, experiment_id="EXP-P", reading=True
    )
    assert read is published
    for reading in (True, False):
        with pytest.raises(ExperimentApplicationError):
            await gate.load_and_authorize_experiment(
                actor=ANONYMOUS, experiment_id="EXP-X", reading=reading
            )
    with pytest.raises(ExperimentApplicationError):
        await gate.load_and_authorize_experiment(actor=ANONYMOUS, experiment_id="EXP-P")


@pytest_asyncio.fixture
async def visitor(study: AsyncSession) -> AsyncIterator[AsyncClient]:
    from app.main import app

    app.dependency_overrides[get_db] = lambda: study
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http
    finally:
        app.dependency_overrides.pop(get_db, None)


@pytest.mark.asyncio
async def test_a_signed_out_visitor_reads_the_study_and_nothing_else(visitor: AsyncClient) -> None:
    stories = await visitor.get("/study/stories")
    published_tally = await visitor.get(
        "/evaluation/study-ratings/tally", params={"plan_version_id": "LPV-t3-w02"}
    )
    published_classwork = await visitor.get(
        "/assessments/study-classwork",
        params={"plan_version_id": "LPV-t3-w02", "student_id": "S01"},
    )
    other_classwork = await visitor.get(
        "/assessments/study-classwork",
        params={"plan_version_id": "LPV-other", "student_id": "S01"},
    )
    published_questions = await visitor.get("/assessments/exit-assessment/LPV-t3-w02/questions")
    other_questions = await visitor.get("/assessments/exit-assessment/LPV-other/questions")
    other_story = await visitor.get("/experiments/EXP-other/story")
    other_statistics = await visitor.get("/evaluation/experiments/EXP-other/statistics")

    assert stories.status_code == 200
    assert [story["experiment_id"] for story in stories.json()] == ["EXP-t2-w09", "EXP-t3-w02"]
    assert published_tally.status_code == 200
    assert published_classwork.status_code == 200
    assert published_questions.status_code != 403
    for refused in (other_classwork, other_questions, other_story, other_statistics):
        assert refused.status_code == 403


@pytest.mark.asyncio
async def test_a_visitor_reads_a_published_lessons_notes_and_no_others(
    visitor: AsyncClient,
) -> None:
    note = await visitor.get("/experiments/EXP-t3-w02/notes/NOTE-t3-w02")
    other_lessons_note = await visitor.get("/experiments/EXP-t3-w02/notes/NOTE-other")
    other_experiment = await visitor.get("/experiments/EXP-other/notes/NOTE-other")

    assert note.status_code == 200
    assert note.json()["manifest"]["title"] == "NOTE-t3-w02"
    assert other_lessons_note.status_code == 404
    assert other_experiment.status_code == 403
