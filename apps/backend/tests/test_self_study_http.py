"""Public self-study over HTTP: anyone may study a published lesson as a guest, and no more."""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator

import casbin
import pytest
import pytest_asyncio
from calm.specification.types import ArtefactReviewStatus, ArtefactScope, ArtefactType
from calm_study.design.types import ConditionRunStatus, ExecutionStatus, InvestigationStatus
from casbin.persist.adapters.string_adapter import StringAdapter
from httpx import ASGITransport, AsyncClient
from sqlalchemy import select, text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.artefacts.core.infrastructure.models import Artefact
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import PlanVersion
from app.domains.assessments.models.study_classwork import StudyClassworkQuestion
from app.domains.curriculum.models.exit_tickets import ExitTicketItem
from app.domains.experiments.domain.study_release import STUDY_INVESTIGATION_ID
from app.domains.experiments.infrastructure.models import (
    Experiment,
    ExperimentConditionRun,
    ExperimentExecution,
    Investigation,
)
from app.domains.self_study.domain.rules import SESSIONS_PER_GUEST
from app.domains.self_study.models.self_study import SelfStudySession
from app.infra.jobs.kinds import WRITE_SELF_STUDY_NOTE
from app.infra.jobs.models import Job
from app.main import app
from app.shared import authz
from app.shared.auth import ROLE_ANONYMOUS, Actor, get_actor
from migrations.data.casbin_policy_seed import _CAPABILITY_POLICIES

pytestmark = pytest.mark.asyncio

TEACHER = uuid.UUID(int=7)
PUBLISHED = "LPV-SS-PUBLISHED"
OPEN_ONLY = "LPV-SS-OPEN"
UNPUBLISHED = "LPV-SS-PRIVATE"
NOTE_PENDING = "LPV-SS-PENDING"
OBJECTIVES = {
    "subject": "Mathematics",
    "grade": "JSS1",
    "term": "First Term",
    "week": 5,
    "topic": "Fractions",
    "subtopic": "Equivalent fractions",
    "lesson_plan_objectives": [
        {"lesson_objective_id": "lop01", "objective_text": "Identify", "objective_order": 1},
        {"lesson_objective_id": "lop02", "objective_text": "Generate", "objective_order": 2},
    ],
}


def _class_note(version_id: str, *, run_id: str | None, status: ArtefactReviewStatus) -> Artefact:
    return Artefact(
        artefact_id=f"ART-{version_id}",
        artefact_type=ArtefactType.POST_CLASS_REVIEW_PACK.value,
        scope=ArtefactScope.CLASS_LEVEL.value,
        plan_version_id=version_id,
        experiment_condition_run_id=run_id,
        manifest={"steps": []},
        review_status=status,
    )


async def _study(db: AsyncSession) -> Investigation:
    found = (
        await db.execute(
            select(Investigation).where(Investigation.investigation_id == STUDY_INVESTIGATION_ID)
        )
    ).scalar_one_or_none()
    if found is not None:
        return found
    investigation = Investigation(
        investigation_id=STUDY_INVESTIGATION_ID,
        investigation_code="CODE-STUDY",
        title="study",
        status=InvestigationStatus.ACTIVE,
    )
    db.add(investigation)
    await db.flush()
    return investigation


async def _lesson(
    db: AsyncSession,
    version_id: str,
    *,
    published: bool,
    choice: bool = True,
    note: ArtefactReviewStatus = ArtefactReviewStatus.APPROVED,
) -> None:
    """A lesson; a published one's class note is its study's first-draw C3 note."""
    db.add(
        PlanVersion(
            version_id=version_id,
            plan_id=f"PLAN-{version_id}",
            source_type="experiment_manual",
            session_plan=OBJECTIVES,
            status=PlanVersionStatus.APPROVED,
        )
    )
    for objective in ("lop01", "lop02"):
        for n in range(2):
            if not choice:
                db.add(
                    StudyClassworkQuestion(
                        plan_version_id=version_id,
                        assessed_set="set",
                        question_n=n,
                        lesson_objective_id=objective,
                        text=f"Find {objective} {n}",
                        answer="22 cm",
                    )
                )
                continue
            db.add(
                ExitTicketItem(
                    subtopic_id="sub-1",
                    plan_version_id=version_id,
                    lesson_objective_id=objective,
                    stem=f"{objective} question {n}",
                    correct_option="A",
                    options={"A": "right", "B": "wrong"},
                )
            )
    if not published:
        db.add(_class_note(version_id, run_id=None, status=ArtefactReviewStatus.APPROVED))
        await db.flush()
        return
    experiment = Experiment(
        experiment_id=f"EXP-{version_id}",
        experiment_code=f"CODE-{version_id}",
        investigation_db_id=(await _study(db)).id,
        teacher_workspace_id=uuid.uuid4(),
        plan_version_id=version_id,
        is_sandbox=False,
    )
    db.add(experiment)
    await db.flush()
    execution = ExperimentExecution(
        execution_id=f"EXE-{version_id}",
        experiment_db_id=experiment.id,
        hypothesis="H1",
        attempt_number=1,
        status=ExecutionStatus.SUCCEEDED,
    )
    db.add(execution)
    await db.flush()
    run_id = f"RUN-{version_id}"
    db.add(
        ExperimentConditionRun(
            experiment_condition_run_id=run_id,
            execution_db_id=execution.id,
            hypothesis="H1",
            condition_code="C3",
            status=ConditionRunStatus.SUCCEEDED,
        )
    )
    db.add(_class_note(version_id, run_id=run_id, status=note))
    await db.flush()


@pytest_asyncio.fixture
async def client(db: AsyncSession, monkeypatch: pytest.MonkeyPatch) -> AsyncIterator[AsyncClient]:
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    await _lesson(db, PUBLISHED, published=True)
    await _lesson(db, UNPUBLISHED, published=False)
    await _lesson(db, OPEN_ONLY, published=True, choice=False)
    await _lesson(db, NOTE_PENDING, published=True, note=ArtefactReviewStatus.PENDING)

    policy = [f"p, {role}, {obj}, {act}, allow" for role, obj, act in _CAPABILITY_POLICIES]
    policy.append(f"g, {TEACHER}, teacher")
    enforcer = casbin.Enforcer(authz.MODEL_PATH, StringAdapter("\n".join(policy)))

    async def _enforcer() -> casbin.Enforcer:
        return enforcer

    async def _db() -> AsyncIterator[AsyncSession]:
        yield db

    monkeypatch.setattr(authz, "get_enforcer", _enforcer)
    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_actor] = lambda: Actor(role=ROLE_ANONYMOUS, auth_id="anonymous")
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http
    finally:
        app.dependency_overrides.clear()


async def _guest(client: AsyncClient) -> dict[str, str]:
    response = await client.post("/self-study/guests")
    assert response.status_code == 201
    return {"x-self-study-guest": response.json()["guest_token"]}


async def test_only_published_lessons_with_an_approved_study_note_are_offered(
    client: AsyncClient,
) -> None:
    topics = {
        topic["plan_version_id"]: topic for topic in (await client.get("/self-study/topics")).json()
    }
    assert set(topics) == {PUBLISHED, OPEN_ONLY}
    assert topics[PUBLISHED]["title"] == "Equivalent fractions"
    assert topics[PUBLISHED]["quick_check_length"] == 4


async def test_a_session_needs_a_guest_token(client: AsyncClient) -> None:
    assert (await client.get("/self-study/sessions")).status_code == 401
    bad = {"x-self-study-guest": "not-a-token"}
    assert (await client.get("/self-study/sessions", headers=bad)).status_code == 401


async def test_an_unpublished_lesson_cannot_be_started(client: AsyncClient) -> None:
    guest = await _guest(client)
    response = await client.post(
        "/self-study/sessions", json={"plan_version_id": UNPUBLISHED}, headers=guest
    )
    assert response.status_code == 404


async def test_the_quick_check_hides_its_answers_and_marking_queues_the_note(
    client: AsyncClient, db: AsyncSession
) -> None:
    guest = await _guest(client)
    started = await client.post(
        "/self-study/sessions", json={"plan_version_id": PUBLISHED}, headers=guest
    )
    assert started.status_code == 201
    session = started.json()
    assert session["status"] == "checking"
    assert len(session["questions"]) == 4
    assert "correct_option" not in started.text

    wrong_set = {session["questions"][0]["item_id"]: "A"}
    path = f"/self-study/sessions/{session['session_id']}/answers"
    assert (await client.post(path, json={"answers": wrong_set}, headers=guest)).status_code == 422

    answers = {question["item_id"]: "A" for question in session["questions"]}
    answers[session["questions"][3]["item_id"]] = "B"
    marked = await client.post(path, json={"answers": answers}, headers=guest)
    assert marked.status_code == 200
    body = marked.json()
    assert (body["status"], body["questions_correct"], body["questions_total"]) == ("writing", 3, 4)
    assert body["overall_band"] == "extend"
    assert body["questions"] == []

    jobs = (await db.execute(select(Job).where(Job.kind == WRITE_SELF_STUDY_NOTE))).scalars().all()
    assert [job.args for job in jobs] == [[session["session_id"]]]
    again = await client.post(path, json={"answers": answers}, headers=guest)
    assert again.status_code == 409


async def test_a_written_note_is_read_without_the_models_html(
    client: AsyncClient, db: AsyncSession
) -> None:
    guest = await _guest(client)
    started = await client.post(
        "/self-study/sessions", json={"plan_version_id": PUBLISHED}, headers=guest
    )
    session_id = started.json()["session_id"]
    row = await db.get(SelfStudySession, session_id)
    assert row is not None
    row.status = "ready"
    row.steps = [
        {"step_id": "s1", "blocks": [{"type": "text", "content": "An <b>isosceles</b> triangle"}]}
    ]
    await db.flush()

    read = (await client.get(f"/self-study/sessions/{session_id}", headers=guest)).json()
    assert read["steps"][0]["blocks"][0]["content"] == "An **isosceles** triangle"


async def test_a_guest_sees_only_their_own_sessions(client: AsyncClient) -> None:
    owner = await _guest(client)
    other = await _guest(client)
    started = await client.post(
        "/self-study/sessions", json={"plan_version_id": PUBLISHED}, headers=owner
    )
    session_id = started.json()["session_id"]
    assert (
        await client.get(f"/self-study/sessions/{session_id}", headers=owner)
    ).status_code == 200
    assert (
        await client.get(f"/self-study/sessions/{session_id}", headers=other)
    ).status_code == 404
    assert (await client.get("/self-study/sessions", headers=other)).json() == []


async def test_a_guest_cannot_start_notes_without_limit(client: AsyncClient) -> None:
    guest = await _guest(client)
    for _ in range(SESSIONS_PER_GUEST):
        response = await client.post(
            "/self-study/sessions", json={"plan_version_id": PUBLISHED}, headers=guest
        )
        assert response.status_code == 201
    over = await client.post(
        "/self-study/sessions", json={"plan_version_id": PUBLISHED}, headers=guest
    )
    assert over.status_code == 429


async def test_a_question_waits_for_the_note(client: AsyncClient) -> None:
    guest = await _guest(client)
    started = await client.post(
        "/self-study/sessions", json={"plan_version_id": PUBLISHED}, headers=guest
    )
    response = await client.post(
        f"/self-study/sessions/{started.json()['session_id']}/questions",
        json={"step_id": "s1", "question": "Why?"},
        headers=guest,
    )
    assert response.status_code == 409


async def test_the_overview_is_for_staff_only(client: AsyncClient) -> None:
    assert (await client.get("/self-study/overview")).status_code in {401, 403}
    app.dependency_overrides[get_actor] = lambda: Actor(
        role="teacher", auth_id="code|t", teacher_id=TEACHER, email=None
    )
    guest = await _guest(client)
    await client.post("/self-study/sessions", json={"plan_version_id": PUBLISHED}, headers=guest)
    rows = (await client.get("/self-study/overview")).json()
    assert [row["title"] for row in rows] == ["Equivalent fractions"]
    assert "guest_id" not in rows[0]


async def test_a_lesson_without_a_class_test_is_checked_by_self_marking(
    client: AsyncClient,
) -> None:
    """Its own classwork, model answer shown, the learner saying whether they got it."""
    guest = await _guest(client)
    started = (
        await client.post(
            "/self-study/sessions", json={"plan_version_id": OPEN_ONLY}, headers=guest
        )
    ).json()
    questions = started["questions"]
    assert {question["kind"] for question in questions} == {"self_marked"}
    assert all(
        question["answer"] == "22 cm" and question["options"] is None for question in questions
    )

    path = f"/self-study/sessions/{started['session_id']}/answers"
    picked = {question["item_id"]: "A" for question in questions}
    assert (await client.post(path, json={"answers": picked}, headers=guest)).status_code == 422

    marks = dict(
        zip([q["item_id"] for q in questions], ["right", "right", "wrong", "unsure"], strict=True)
    )
    body = (await client.post(path, json={"answers": marks}, headers=guest)).json()
    assert (body["status"], body["questions_correct"], body["questions_total"]) == ("writing", 2, 4)
