"""End to end over HTTP: the /materials routes, the production permission table, the database.

Only the two things that cannot run in a test are stood in for: the language model (a
writer and a question generator that return fixed content) and the class-and-subject
ownership lookup. Everything else — routing, authentication by role, the Casbin policy the
seed writes, services, persistence, approvals and the class test's release — is real.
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
from sqlalchemy import select, text

from app.db.deps import get_db
from app.domains.artefact_revision.application.lesson_note_draft_executor import (
    LessonNoteDraftRevisionExecutor,
)
from app.domains.artefact_revision.application.service import ArtefactRevisionService
from app.domains.artefacts.core.domain.specification import ArtefactSpec
from app.domains.artefacts.core.infrastructure.specifications import (
    SqlAlchemyMaterialSpecifications,
)
from app.domains.artefacts.lesson_note_draft.application.draft import (
    DraftLessonNote,
    NoteLesson,
    NoteStepInput,
)
from app.domains.artefacts.lesson_note_draft.application.service import LessonNoteDraftService
from app.domains.artefacts.lesson_note_draft.domain.note import NoteStep, NoteStepDraft
from app.domains.artefacts.lesson_note_draft.infrastructure.repository import (
    SqlAlchemyLessonNoteDrafts,
)
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionStatus
from app.domains.artefacts.types.lesson_plan.infrastructure.models.plans import (
    LessonPlan,
    PlanVersion,
)
from app.domains.assessments.application.diagnostic_generator import DiagnosticMCQItem
from app.domains.assessments.application.diagnostic_service import DiagnosticGenerationService
from app.domains.assessments.infrastructure.repository import ClassTestMaterials
from app.domains.materials.api import routes as material_routes
from app.domains.materials.infrastructure import generators
from app.domains.teaching.models.syllabus import LessonPeriod
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, get_actor
from data_migrations.casbin_policy_seed import _CAPABILITY_POLICIES
from data_migrations.material_specification_seed import seed_material_specifications

PLAN = "LPV-HTTP-1"
TEACHER = uuid.UUID(int=701)
OTHER_TEACHER = uuid.UUID(int=702)
RESEARCHER = uuid.UUID(int=703)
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


def _actor(user_id: uuid.UUID | None, role: str) -> Actor:
    return Actor(
        role=role,
        auth_id=f"code|{user_id}",
        teacher_id=user_id,
        email=None,
        full_name={TEACHER: "Teacher One", RESEARCHER: "Researcher"}.get(user_id),  # type: ignore[arg-type]
    )


class _Writer:
    async def write(
        self, *, brief: ArtefactSpec, lesson: NoteLesson, step: NoteStepInput
    ) -> NoteStepDraft:
        return NoteStepDraft(
            title=step.title,
            teaching_points=["Brackets first, then multiplication, then addition."],
            board_summary="B, then × and ÷, then + and −.",
        )


class _Reviser:
    async def revise(
        self,
        *,
        brief: ArtefactSpec,
        current_parts: list[NoteStep],
        highlighted_part: str,
        instruction: str,
    ) -> tuple[list[NoteStepDraft], str]:
        return (
            [
                NoteStepDraft(**part.model_dump(include=set(NoteStepDraft.model_fields)))
                for part in current_parts
            ],
            f"Applied: {instruction}",
        )


class _Questions:
    async def generate(self, *, brief: ArtefactSpec, **_: object) -> list[DiagnosticMCQItem]:
        return [
            DiagnosticMCQItem(
                stem="2 + 3 × 4 = ?",
                options={"A": "20", "B": "14", "C": "24", "D": "9"},
                correct_option="B",
                distractor_misconceptions={"A": "add_before_multiply", "C": "x", "D": "y"},
                difficulty="easy",
            )
        ]


def _policy() -> str:
    rows = [f"p, {role}, {obj}, {act}, allow" for role, obj, act in _CAPABILITY_POLICIES]
    rows += [
        f"g, {TEACHER}, teacher",
        f"g, {OTHER_TEACHER}, teacher",
        f"g, {RESEARCHER}, researcher",
    ]
    return "\n".join(rows)


@pytest_asyncio.fixture
async def client(db, monkeypatch) -> AsyncIterator[tuple[AsyncClient, _Caller]]:  # type: ignore[no-untyped-def]
    enforcer = casbin.Enforcer(authz.MODEL_PATH, StringAdapter(_policy()))

    async def _enforcer() -> casbin.Enforcer:
        return enforcer

    async def _owns(db, *, teacher_id: uuid.UUID, plan_version_id: str) -> bool:  # type: ignore[no-untyped-def]
        return teacher_id == TEACHER and plan_version_id == PLAN

    monkeypatch.setattr(authz, "get_enforcer", _enforcer)
    monkeypatch.setattr(material_routes, "teacher_owns_plan_version", _owns)
    monkeypatch.setattr(
        generators,
        "build_lesson_note_draft_service",
        lambda: LessonNoteDraftService(
            SqlAlchemyLessonNoteDrafts(),
            DraftLessonNote(_Writer()),
            SqlAlchemyMaterialSpecifications(),
        ),
    )
    monkeypatch.setattr(
        generators,
        "build_diagnostic_service",
        lambda: DiagnosticGenerationService(
            generator=_Questions(),  # type: ignore[arg-type]
            specifications=SqlAlchemyMaterialSpecifications(),
            materials=ClassTestMaterials(),
        ),
    )
    monkeypatch.setattr(
        "app.domains.artefact_revision.infrastructure.wiring.build_artefact_revision_service",
        lambda: ArtefactRevisionService(
            (
                LessonNoteDraftRevisionExecutor(
                    SqlAlchemyLessonNoteDrafts(), _Reviser(), SqlAlchemyMaterialSpecifications()
                ),
            )
        ),
    )

    await db.execute(text("SET FOREIGN_KEY_CHECKS=0"))
    period_id = uuid.uuid4()
    db.add_all(
        [
            LessonPeriod(
                id=period_id, scheme_of_work_id=uuid.uuid4(), period_number=1, subtopic_id="sub-1"
            ),
            LessonPlan(
                plan_id="P-HTTP-1",
                lesson_period_id=period_id,
                title="Order of operations",
                subject="Mathematics",
                track="General",
                grade="JSS1",
            ),
            PlanVersion(
                version_id=PLAN,
                plan_id="P-HTTP-1",
                source_type="experiment_manual",
                session_plan=SESSION_PLAN,
                status=PlanVersionStatus.DRAFT,
            ),
        ]
    )
    await db.flush()
    connection = await db.connection()
    await connection.run_sync(seed_material_specifications)

    caller = _Caller(_actor(TEACHER, "teacher"))

    async def _db() -> AsyncIterator:
        yield db

    app.dependency_overrides[get_db] = _db
    app.dependency_overrides[get_actor] = lambda: caller.actor
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as http:
            yield http, caller
    finally:
        app.dependency_overrides.clear()


@pytest.mark.asyncio
async def test_a_teacher_generates_revises_and_approves_materials_over_http(client, db) -> None:  # type: ignore[no-untyped-def]
    http, caller = client

    types = (await http.get("/materials/types")).json()
    assert sorted(t["type"] for t in types) == ["class-test", "lesson-note-draft", "revision-pack"]
    assert {t["spec"]["revision"] for t in types} == {1}

    made = await http.post(
        "/materials", json={"plan_version_id": PLAN, "type": "lesson-note-draft"}
    )
    assert made.status_code == 201, made.text
    draft = made.json()
    assert (draft["review_status"], draft["version"]) == ("pending", 1)
    assert draft["provenance"]["specification"] == {"kind": "lesson_note_draft", "revision": 1}
    assert draft["content"]["steps"][0]["title"] == "BODMAS"

    test = (
        await http.post("/materials", json={"plan_version_id": PLAN, "type": "class-test"})
    ).json()
    assert test["type"] == "class-test"
    assert [item["stem"] for item in test["content"]["items"]] == ["2 + 3 × 4 = ?"]

    listed = (await http.get("/materials", params={"plan_version_id": PLAN})).json()
    assert {m["type"] for m in listed} == {"lesson-note-draft", "class-test"}

    revised = await http.post(
        f"/materials/{draft['id']}/revisions", json={"feedback": "Add a board diagram."}
    )
    assert revised.status_code == 201, revised.text
    assert revised.json()["summary"] == "Applied: Add a board diagram."
    history = (await http.get(f"/materials/{draft['id']}/revisions")).json()
    assert [(r["turn_number"], r["feedback"]) for r in history] == [(1, "Add a board diagram.")]
    assert (await http.get(f"/materials/{draft['id']}")).json()["version"] == 2

    approved = await http.post(f"/materials/{draft['id']}/approvals", json={"expected_version": 2})
    assert approved.status_code == 201, approved.text
    assert approved.json()["review_status"] == "approved"
    approvals = (await http.get(f"/materials/{draft['id']}/approvals")).json()
    assert [(a["approved_version"], a["approved_by"]) for a in approvals] == [(2, "Teacher One")]

    sent = await http.post(
        f"/materials/{test['id']}/approvals", json={"expected_version": test["version"]}
    )
    assert sent.status_code == 201, sent.text
    released_by = (
        await db.execute(
            select(PlanVersion.assessment_released_by).where(PlanVersion.version_id == PLAN)
        )
    ).scalar_one()
    assert released_by == "Teacher One"
    locked = await http.post(f"/materials/{test['id']}/revisions", json={"feedback": "Harder."})
    assert locked.status_code == 409

    refused = await http.post(
        "/materials", json={"plan_version_id": PLAN, "type": "class-test", "pipeline": "2026-08-25"}
    )
    assert refused.status_code == 422
    learner_pack = await http.post(
        "/materials", json={"plan_version_id": PLAN, "type": "revision-pack", "level": "learner"}
    )
    assert learner_pack.status_code == 422

    caller.actor = _actor(OTHER_TEACHER, "teacher")
    assert (await http.get(f"/materials/{draft['id']}")).status_code == 403
    assert (await http.get("/materials", params={"plan_version_id": PLAN})).status_code == 403
    assert (await http.get("/materials")).json() == []

    caller.actor = Actor(role="anonymous", auth_id="anonymous")
    assert (await http.get("/materials/types")).status_code == 403


@pytest.mark.asyncio
async def test_only_a_researcher_adds_a_spec_revision_over_http(client) -> None:  # type: ignore[no-untyped-def]
    http, caller = client
    current = (await http.get("/materials/types/lesson-note-draft")).json()["spec"]
    body = {
        key: current[key] for key in ("material", "audience", "levels", "structure", "adaptable")
    }
    body["requirements"] = ["Keep each step to one page."]

    assert (
        await http.post("/materials/types/lesson-note-draft/specs", json=body)
    ).status_code == 403

    caller.actor = _actor(RESEARCHER, "research_manager")
    added = await http.post("/materials/types/lesson-note-draft/specs", json=body)
    assert added.status_code == 201, added.text
    assert added.json()["revision"] == 2
    revisions = (await http.get("/materials/types/lesson-note-draft/specs")).json()
    assert [r["revision"] for r in revisions] == [1, 2]
    assert (await http.get("/materials/types/lesson-note-draft/specs/1")).json()[
        "requirements"
    ] != ["Keep each step to one page."]

    invalid = await http.post(
        "/materials/types/lesson-note-draft/specs",
        json={**body, "levels": ["class", "learner"], "adaptable": []},
    )
    assert invalid.status_code == 422


@pytest.mark.asyncio
async def test_an_approval_of_a_version_the_teacher_did_not_see_is_refused(client) -> None:  # type: ignore[no-untyped-def]
    http, _ = client
    draft = (
        await http.post("/materials", json={"plan_version_id": PLAN, "type": "lesson-note-draft"})
    ).json()
    await http.post(f"/materials/{draft['id']}/revisions", json={"feedback": "Shorter."})

    stale = await http.post(f"/materials/{draft['id']}/approvals", json={"expected_version": 1})

    assert stale.status_code == 409
