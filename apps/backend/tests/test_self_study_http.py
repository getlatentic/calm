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
from tests.lesson_support import lesson_taught_by

pytestmark = pytest.mark.asyncio

TEACHER = uuid.UUID(int=7)
OTHER_TEACHER = uuid.UUID(int=8)
#: Published, with the study's approved class note.
PUBLISHED = "LPV-SS-PUBLISHED"
#: Published, its study note not approved, and no other class note yet.
NO_NOTE = "LPV-SS-NO-NOTE"
#: Published, its study note not approved, but a class note made for it earlier.
KEPT_NOTE = "LPV-SS-KEPT"
UNPUBLISHED = "LPV-SS-PRIVATE"
NOTE = {
    "steps": [
        {"step_id": "s1", "title": "Equivalent", "blocks": [{"type": "text", "content": "Half"}]},
        {"step_id": "s2", "title": "Generate", "blocks": [{"type": "text", "content": "Two"}]},
    ]
}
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
        artefact_id=f"ART-{version_id}-{run_id or 'lesson'}",
        artefact_type=ArtefactType.POST_CLASS_REVIEW_PACK.value,
        scope=ArtefactScope.CLASS_LEVEL.value,
        plan_version_id=version_id,
        experiment_condition_run_id=run_id,
        manifest=NOTE,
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
    note: ArtefactReviewStatus = ArtefactReviewStatus.APPROVED,
) -> None:
    """A lesson; a published one's study note is its experiment's first-draw C3 note."""
    db.add(
        PlanVersion(
            version_id=version_id,
            plan_id=f"PLAN-{version_id}",
            source_type="experiment_manual",
            session_plan=OBJECTIVES,
            status=PlanVersionStatus.APPROVED,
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
    db.add_all(lesson_taught_by(f"PLAN-{PUBLISHED}", TEACHER))
    await _lesson(db, UNPUBLISHED, published=False)
    await _lesson(db, NO_NOTE, published=True, note=ArtefactReviewStatus.PENDING)
    await _lesson(db, KEPT_NOTE, published=True, note=ArtefactReviewStatus.PENDING)
    db.add(_class_note(KEPT_NOTE, run_id=None, status=ArtefactReviewStatus.PENDING))
    await db.flush()

    policy = [f"p, {role}, {obj}, {act}, allow" for role, obj, act in _CAPABILITY_POLICIES]
    policy.append(f"g, {TEACHER}, teacher")
    policy.append(f"g, {OTHER_TEACHER}, teacher")
    policy.append(f"g, {uuid.UUID(int=9)}, researcher")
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


async def _start(client: AsyncClient, guest: dict[str, str], lesson: str) -> dict:
    response = await client.post(
        "/self-study/sessions", json={"plan_version_id": lesson}, headers=guest
    )
    assert response.status_code == 201
    return response.json()


async def _jobs(db: AsyncSession) -> list[list[str]]:
    rows = (await db.execute(select(Job).where(Job.kind == WRITE_SELF_STUDY_NOTE))).scalars()
    return [job.args for job in rows]


async def test_every_published_lesson_is_offered(client: AsyncClient) -> None:
    topics = {
        topic["plan_version_id"]: topic for topic in (await client.get("/self-study/topics")).json()
    }
    assert set(topics) == {PUBLISHED, NO_NOTE, KEPT_NOTE}
    assert topics[PUBLISHED]["title"] == "Equivalent fractions"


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


async def test_a_lesson_with_its_study_note_opens_on_it_at_once(
    client: AsyncClient, db: AsyncSession
) -> None:
    session = await _start(client, await _guest(client), PUBLISHED)
    assert (session["status"], session["sections_total"]) == ("ready", 2)
    assert [step["step_id"] for step in session["steps"]] == ["s1", "s2"]
    assert "questions" not in session
    assert await _jobs(db) == []


async def test_a_lesson_keeps_the_class_note_made_for_it(
    client: AsyncClient, db: AsyncSession
) -> None:
    session = await _start(client, await _guest(client), KEPT_NOTE)
    assert session["status"] == "ready"
    assert await _jobs(db) == []


async def test_a_lesson_without_a_note_has_one_written(
    client: AsyncClient, db: AsyncSession
) -> None:
    session = await _start(client, await _guest(client), NO_NOTE)
    assert (session["status"], session["steps"]) == ("writing", [])
    assert await _jobs(db) == [[session["session_id"]]]


async def test_a_note_is_read_without_the_models_html(
    client: AsyncClient, db: AsyncSession
) -> None:
    guest = await _guest(client)
    session_id = (await _start(client, guest, PUBLISHED))["session_id"]
    row = await db.get(SelfStudySession, session_id)
    assert row is not None
    row.manifest = {
        "steps": [
            {"step_id": "s1", "blocks": [{"type": "text", "content": "An <b>isosceles</b> one"}]}
        ]
    }
    await db.flush()

    read = (await client.get(f"/self-study/sessions/{session_id}", headers=guest)).json()
    assert read["steps"][0]["blocks"][0]["content"] == "An **isosceles** one"


async def test_a_guest_sees_only_their_own_sessions(client: AsyncClient) -> None:
    owner = await _guest(client)
    other = await _guest(client)
    session_id = (await _start(client, owner, PUBLISHED))["session_id"]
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
        await _start(client, guest, PUBLISHED)
    over = await client.post(
        "/self-study/sessions", json={"plan_version_id": PUBLISHED}, headers=guest
    )
    assert over.status_code == 429


async def test_a_question_waits_for_the_note(client: AsyncClient) -> None:
    guest = await _guest(client)
    session = await _start(client, guest, NO_NOTE)
    response = await client.post(
        f"/self-study/sessions/{session['session_id']}/questions",
        json={"step_id": "s1", "question": "Why?"},
        headers=guest,
    )
    assert response.status_code == 409


async def test_the_overview_is_for_staff_only(client: AsyncClient) -> None:
    assert (await client.get("/self-study/overview")).status_code in {401, 403}
    app.dependency_overrides[get_actor] = lambda: Actor(
        role="teacher", auth_id="code|t", teacher_id=TEACHER, email=None
    )
    await _start(client, await _guest(client), PUBLISHED)
    rows = (await client.get("/self-study/overview")).json()
    assert [row["title"] for row in rows] == ["Equivalent fractions"]
    assert "guest_id" not in rows[0]


async def test_a_teacher_sees_only_the_sessions_of_lessons_they_teach(
    client: AsyncClient,
) -> None:
    await _start(client, await _guest(client), PUBLISHED)
    await _start(client, await _guest(client), KEPT_NOTE)

    app.dependency_overrides[get_actor] = lambda: Actor(
        role="teacher", auth_id="code|t", teacher_id=TEACHER, email=None
    )
    mine = (await client.get("/self-study/overview")).json()
    app.dependency_overrides[get_actor] = lambda: Actor(
        role="teacher", auth_id="code|o", teacher_id=OTHER_TEACHER, email=None
    )
    theirs = (await client.get("/self-study/overview")).json()
    app.dependency_overrides[get_actor] = lambda: Actor(
        role="research_manager", auth_id="code|r", teacher_id=uuid.UUID(int=9), email=None
    )
    everything = (await client.get("/self-study/overview")).json()

    assert len(mine) == 1 and theirs == [] and len(everything) == 2
