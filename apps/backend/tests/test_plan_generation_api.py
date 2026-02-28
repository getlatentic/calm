from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.db.deps import get_db
from app.domains.lesson_generator.agents.schema_validator import SchemaValidationResult
from app.domains.lesson_generator.deps import (
    get_lesson_plan_generator,
    get_schema_validator,
)
from app.domains.lesson_generator.services.generator import LessonPlanGenerationResult
from app.domains.plans import routes as plans_routes
from app.domains.plans.service import PlanVersionInfo, SessionContext
from app.main import app

client = TestClient(app)


class DummyGenerator:
    def __init__(self, plan_ir):
        self.plan_ir = plan_ir

    async def generate(self, *args, **kwargs):
        return LessonPlanGenerationResult(
            lesson_plan_markdown="# Lesson Plan\n- Starter\n- Activity",
            plan_ir=self.plan_ir,
            run_metadata={"model": "test", "prompt_inputs": {}},
        )


class DummySchemaValidator:
    def __init__(self, schema_errors=None, context_errors=None):
        self.schema_errors = schema_errors or []
        self.context_errors = context_errors or []

    def validate(self, plan_ir, session_context):
        return SchemaValidationResult(
            schema_errors=self.schema_errors,
            context_errors=self.context_errors,
        )


def _fake_db():
    yield object()


class FakeQuery:
    def __init__(self, plan_version):
        self.plan_version = plan_version

    def filter(self, *args, **kwargs):
        return self

    def one_or_none(self):
        return self.plan_version


class FakeSession:
    def __init__(self, plan_version):
        self.plan_version = plan_version
        self.committed = False

    def query(self, model):
        return FakeQuery(self.plan_version)

    def commit(self):
        self.committed = True

    def refresh(self, instance):
        return instance


def _session_context():
    return SessionContext(
        session_id="SS1-GMATH-T1-W01-S01",
        subject="Mathematics (General)",
        track="General",
        grade="SS1",
        term="First Term",
        week=1,
        day_index=1,
        topic="Revision and number bases",
        subtopic="Place value and number systems",
        duration_minutes=40,
        session_objectives=["Convert numbers between common bases"],
        general_objectives=["Convert numbers between common bases"],
        reference_materials=[],
    )


def test_generate_plan_success(monkeypatch):
    valid_plan_ir = {
        "plan_id": "LP-SS1-GMATH-T1-W01-S01",
        "session_id": "SS1-GMATH-T1-W01-S01",
        "subject": "Mathematics (General)",
        "track": "General",
        "grade": "SS1",
        "term": "First Term",
        "week": 1,
        "topic": "Revision and number bases",
        "subtopic": "Place value and number systems",
        "objectives": ["Convert numbers between common bases"],
        "steps": [
            {
                "step_id": "step-1",
                "type": "explain",
                "title": "Place value",
                "content": "Explain place value.",
                "estimated_minutes": 10,
            }
        ],
    }

    monkeypatch.setattr(plans_routes, "build_session_context", lambda *_: _session_context())
    monkeypatch.setattr(
        plans_routes,
        "persist_plan_version",
        lambda *args, **kwargs: PlanVersionInfo(
            plan_id="LP-SS1-GMATH-T1-W01-S01",
            version_id="LPV-123",
            status="draft",
        ),
    )

    app.dependency_overrides[get_db] = _fake_db
    app.dependency_overrides[get_lesson_plan_generator] = lambda: DummyGenerator(valid_plan_ir)
    app.dependency_overrides[get_schema_validator] = lambda: DummySchemaValidator()

    response = client.post(
        "/plans/generate",
        json={"session_id": "SS1-GMATH-T1-W01-S01", "time_budget_minutes": 40},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["plan_id"] == "LP-SS1-GMATH-T1-W01-S01"
    assert body["version_id"] == "LPV-123"
    assert body["version_status"] == "draft"
    assert "lesson_plan_markdown" in body

    app.dependency_overrides.clear()


def test_generate_plan_session_missing(monkeypatch):
    monkeypatch.setattr(plans_routes, "build_session_context", lambda *_: None)

    app.dependency_overrides[get_db] = _fake_db
    app.dependency_overrides[get_lesson_plan_generator] = lambda: DummyGenerator({})
    app.dependency_overrides[get_schema_validator] = lambda: DummySchemaValidator()

    response = client.post("/plans/generate", json={"session_id": "missing"})
    assert response.status_code == 404

    app.dependency_overrides.clear()


def test_generate_plan_invalid_plan_ir(monkeypatch):
    invalid_plan_ir = {"plan_id": "LP-1"}

    monkeypatch.setattr(plans_routes, "build_session_context", lambda *_: _session_context())
    monkeypatch.setattr(
        plans_routes,
        "persist_plan_version",
        lambda *_: PlanVersionInfo(
            plan_id="LP-SS1-GMATH-T1-W01-S01",
            version_id="LPV-123",
            status="draft",
        ),
    )

    app.dependency_overrides[get_db] = _fake_db
    app.dependency_overrides[get_lesson_plan_generator] = lambda: DummyGenerator(invalid_plan_ir)
    app.dependency_overrides[get_schema_validator] = lambda: DummySchemaValidator(
        schema_errors=[{"path": ["plan_id"], "message": "missing"}]
    )

    response = client.post(
        "/plans/generate",
        json={"session_id": "SS1-GMATH-T1-W01-S01", "time_budget_minutes": 40},
    )
    assert response.status_code == 422

    app.dependency_overrides.clear()


def test_approve_plan_version_success():
    plan_version = SimpleNamespace(
        plan_id="LP-SS1-GMATH-T1-W01-S01",
        version_id="LPV-123",
        status="draft",
        approved_at=None,
        approved_by=None,
    )

    def _fake_db_session():
        yield FakeSession(plan_version)

    app.dependency_overrides[get_db] = _fake_db_session

    response = client.post(
        "/plans/approve",
        json={"version_id": "LPV-123", "approved_by": "teacher"},
    )

    assert response.status_code == 200
    body = response.json()
    assert body["version_id"] == "LPV-123"
    assert body["status"] == "approved"
    assert body["approved_by"] == "teacher"

    app.dependency_overrides.clear()


def test_approve_plan_version_missing():
    def _fake_db_session():
        yield FakeSession(None)

    app.dependency_overrides[get_db] = _fake_db_session

    response = client.post("/plans/approve", json={"version_id": "missing"})

    assert response.status_code == 404

    app.dependency_overrides.clear()
