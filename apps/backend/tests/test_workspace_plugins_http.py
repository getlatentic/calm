"""A workspace's owner adds a library plugin; only that workspace's classes can make it.

Through the real routes and the real database; only the caller and the policy are stood in for.
"""

from __future__ import annotations

import uuid
from collections.abc import AsyncIterator
from dataclasses import dataclass

import casbin
import pytest
import pytest_asyncio
from casbin.persist.adapters.string_adapter import StringAdapter
from httpx import ASGITransport, AsyncClient
from sqlalchemy import text
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.deps import get_db
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.content.api import routes as content_routes
from app.domains.school.domain.membership import WorkspaceRole
from app.domains.school.models import Class, School, SchoolMember, TermClassSubject
from app.domains.teaching.models.syllabus import LessonPeriod, SchemeOfWork
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, get_actor
from migrations.data.casbin_policy_seed import _CAPABILITY_POLICIES
from migrations.data.content_registry_seed import seed_content_registry

ADA, BISI, CHIDI = uuid.UUID(int=801), uuid.UUID(int=802), uuid.UUID(int=803)
SESSION_PLAN = {
    "subject": "Mathematics",
    "grade": "JSS1",
    "topic": "Order of operations",
    "lesson_plan_objectives": [
        {"lesson_objective_id": "lop01", "objective_text": "Use the order of operations"}
    ],
    "steps": [
        {"step_id": "s1", "step_kind": "core", "lesson_objective_id": "lop01", "title": "BODMAS"}
    ],
}


@dataclass
class _Caller:
    actor: Actor


def _actor(user_id: uuid.UUID) -> Actor:
    return Actor(
        role="teacher",
        auth_id=f"google|{user_id}",
        teacher_id=user_id,
        email=None,
        full_name={ADA: "Ada", BISI: "Bisi", CHIDI: "Chidi"}[user_id],
    )


def _policy() -> str:
    rows = [f"p, {role}, {obj}, {act}, allow" for role, obj, act in _CAPABILITY_POLICIES]
    rows += [f"g, {person}, teacher" for person in (ADA, BISI, CHIDI)]
    return "\n".join(rows)


async def _workspace_with_a_plan(
    db: AsyncSession, plan_version: str, members: dict[uuid.UUID, WorkspaceRole]
) -> uuid.UUID:
    school = School(name=f"Workspace {uuid.uuid4().hex[:8]}", code=f"T-{uuid.uuid4().hex[:16]}")
    db.add(school)
    await db.flush()
    classroom = Class(name="JSS1", school_id=school.id, grade_level_id=uuid.uuid4())
    db.add(classroom)
    await db.flush()
    tcs = TermClassSubject(
        course_id=uuid.uuid4(), class_id=classroom.id, term="First Term", year="2026"
    )
    db.add(tcs)
    await db.flush()
    week = SchemeOfWork(term_class_subject_id=tcs.id, week_number=1, title="Week 1")
    db.add(week)
    await db.flush()
    period = LessonPeriod(scheme_of_work_id=week.id, period_number=1, subtopic_id="sub-1")
    db.add(period)
    await db.flush()
    plan_id = f"P-{plan_version}"
    db.add_all(
        [
            LessonPlan(
                plan_id=plan_id,
                lesson_period_id=period.id,
                title="Order of operations",
                subject="Mathematics",
                track="General",
                grade="JSS1",
            ),
            PlanVersion(
                version_id=plan_version,
                plan_id=plan_id,
                source_type="experiment_manual",
                session_plan=SESSION_PLAN,
                status=PlanVersionStatus.APPROVED,
            ),
            *[
                SchoolMember(school_id=school.id, user_id=person, role=role)
                for person, role in members.items()
            ],
        ]
    )
    await db.flush()
    return school.id


@pytest_asyncio.fixture
async def world(
    db: AsyncSession, monkeypatch: pytest.MonkeyPatch
) -> AsyncIterator[tuple[AsyncClient, _Caller, uuid.UUID, uuid.UUID]]:
    enforcer = casbin.Enforcer(authz.MODEL_PATH, StringAdapter(_policy()))

    async def _enforcer() -> casbin.Enforcer:
        return enforcer

    async def _owns(db: AsyncSession, *, teacher_id: uuid.UUID, plan_version_id: str) -> bool:
        return True

    monkeypatch.setattr(authz, "get_enforcer", _enforcer)
    monkeypatch.setattr(content_routes, "teacher_owns_plan_version", _owns)
    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    adas = await _workspace_with_a_plan(
        db, "LPV-ADA", {ADA: WorkspaceRole.OWNER, BISI: WorkspaceRole.TEACHER}
    )
    chidis = await _workspace_with_a_plan(db, "LPV-CHIDI", {CHIDI: WorkspaceRole.OWNER})
    await (await db.connection()).run_sync(seed_content_registry)
    await db.commit()

    caller = _Caller(_actor(ADA))

    async def _db() -> AsyncIterator[AsyncSession]:
        yield db

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_actor] = lambda: caller.actor
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http, caller, adas, chidis
    finally:
        app.dependency_overrides.clear()


async def _types(http: AsyncClient, workspace: uuid.UUID) -> set[str]:
    return {t["type"] for t in (await http.get(f"/content/types?workspace={workspace}")).json()}


async def _make(http: AsyncClient, plan_version: str) -> tuple[int, object]:
    made = await http.post("/content", json={"plan_version_id": plan_version, "type": "flashcards"})
    return made.status_code, made.json().get("detail")


async def _materials(http: AsyncClient) -> set[str]:
    return {m["type"] for m in (await http.get("/content/preferences")).json()["materials"]}


def _added(answer: dict) -> dict[str, bool]:  # type: ignore[type-arg]
    return {p["folder"]: p["added"] for p in answer["plugins"]}


@pytest.mark.asyncio
async def test_a_plugin_the_owner_adds_is_made_only_in_their_workspace(world) -> None:  # type: ignore[no-untyped-def]
    http, caller, adas, chidis = world
    listed = (await http.get(f"/workspaces/{adas}/plugins")).json()
    assert _added(listed)["flashcards"] is False and listed["can_change"] is True
    assert await _make(http, "LPV-ADA") == (409, "material_not_added_to_the_workspace")

    added = await http.put(f"/workspaces/{adas}/plugins/flashcards")

    assert added.status_code == 200, added.text
    assert _added(added.json())["flashcards"] is True
    assert "flashcards" in await _types(http, adas)
    assert "flashcards" not in await _types(http, chidis)
    assert (await _make(http, "LPV-ADA"))[0] == 202
    assert await _make(http, "LPV-CHIDI") == (409, "material_not_added_to_the_workspace")
    assert "flashcards" in await _materials(http)
    caller.actor = _actor(BISI)
    assert "flashcards" in await _materials(http), "every member's classes can make it"
    caller.actor = _actor(CHIDI)
    assert "flashcards" not in await _materials(http)
    assert _added((await http.get(f"/workspaces/{chidis}/plugins")).json())["flashcards"] is False


@pytest.mark.asyncio
async def test_removing_a_plugin_stops_the_workspace_making_it_and_it_can_come_back(world) -> None:  # type: ignore[no-untyped-def]
    http, _, adas, _ = world
    await http.put(f"/workspaces/{adas}/plugins/flashcards")

    removed = await http.delete(f"/workspaces/{adas}/plugins/flashcards")

    assert _added(removed.json())["flashcards"] is False
    assert "flashcards" not in await _types(http, adas)
    assert await _make(http, "LPV-ADA") == (409, "material_not_added_to_the_workspace")
    again = await http.put(f"/workspaces/{adas}/plugins/flashcards")
    assert _added(again.json())["flashcards"] is True
    assert (await _make(http, "LPV-ADA"))[0] == 202


@pytest.mark.asyncio
async def test_only_the_owner_changes_plugins_and_a_stranger_sees_none(world) -> None:  # type: ignore[no-untyped-def]
    http, caller, adas, _ = world
    caller.actor = _actor(BISI)

    seen = await http.get(f"/workspaces/{adas}/plugins")
    refused = {
        "teacher adds": await http.put(f"/workspaces/{adas}/plugins/flashcards"),
        "teacher removes": await http.delete(f"/workspaces/{adas}/plugins/flashcards"),
    }
    caller.actor = _actor(CHIDI)
    refused["stranger looks"] = await http.get(f"/workspaces/{adas}/plugins")
    caller.actor = _actor(ADA)
    refused["not in the library"] = await http.put(f"/workspaces/{adas}/plugins/nothing-here")
    refused["a path"] = await http.put(f"/workspaces/{adas}/plugins/..%2Fplugins%2Fclass-test")

    assert seen.status_code == 200 and seen.json()["can_change"] is False
    assert {why: r.status_code for why, r in refused.items()} == {
        "teacher adds": 403,
        "teacher removes": 403,
        "stranger looks": 404,
        "not in the library": 404,
        "a path": 404,
    }
    assert "flashcards" not in await _types(http, adas)
