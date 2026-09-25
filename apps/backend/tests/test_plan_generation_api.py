from fastapi.testclient import TestClient

from app.db.deps import get_db
from app.domains.artefacts.specifications.seed import seed_specification
from app.domains.artefacts.types.lesson_plan.application import service as plans_application_service
from app.domains.artefacts.types.lesson_plan.deps import get_content_specifications
from app.domains.artefacts.types.lesson_plan.domain.types import PlanVersionInfo, SessionContext
from app.domains.artefacts.types.lesson_plan.drafting.application.runtime import GeneratedLessonPlan
from app.domains.artefacts.types.lesson_plan.drafting.deps import (
    get_lesson_generation_service,
    get_session_plan_validator,
)
from app.domains.artefacts.types.lesson_plan.drafting.validation.validator_service import (
    SessionPlanValidationResult,
)
from app.main import app
from app.shared import authz
from app.shared.auth import Actor, get_actor

client = TestClient(app)

_TEST_MANAGER = Actor(role="research_manager", auth_id="code|uncle-tosin", full_name="Uncle Tosin")


async def _noop_enforce(*_args, **_kwargs) -> None:
    """Allow every call — the Casbin layer has its own tests in ``test_authz.py``."""
    return None


def _override_actor_as_manager(monkeypatch) -> None:  # type: ignore[no-untyped-def]
    """Approval is gated; these are route-handler tests, so we (a) make the actor
    a manager and (b) short-circuit the Casbin enforcer (covered elsewhere), for this
    test only."""
    app.dependency_overrides[get_actor] = lambda: _TEST_MANAGER
    monkeypatch.setattr(authz, "enforce", _noop_enforce)


class DummyGenerator:
    def __init__(self, session_plan):
        self.session_plan = session_plan
        self.last_kwargs = None

    async def generate(self, *args, **kwargs):
        self.last_kwargs = kwargs
        return GeneratedLessonPlan(
            session_plan=self.session_plan,
            run_metadata={"model": "test", "prompt_inputs": {}},
        )


class SeededSpecifications:
    """The specification store as seeded, without a database."""

    async def current(self, db, kind):
        return seed_specification(kind)


class DummySchemaValidator:
    def __init__(self, schema_errors=None, context_errors=None):
        self.schema_errors = schema_errors or []
        self.context_errors = context_errors or []

    def validate(self, session_plan, session_context):
        return SessionPlanValidationResult(
            schema_errors=self.schema_errors,
            context_errors=self.context_errors,
        )


async def _fake_db():
    yield object()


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
    _override_actor_as_manager(monkeypatch)
    valid_session_plan = {
        "plan_id": "LP-SS1-GMATH-T1-W01-S01",
        "session_id": "SS1-GMATH-T1-W01-S01",
        "subject": "Mathematics (General)",
        "track": "General",
        "grade": "SS1",
        "term": "First Term",
        "week": 1,
        "topic": "Revision and number bases",
        "subtopic": "Place value and number systems",
        "curriculum_objectives": [
            {
                "curriculum_objective_id": "cur_obj01",
                "objective_text": "Convert numbers between common bases",
                "objective_order": 1,
            }
        ],
        "lesson_plan_objectives": [
            {
                "lesson_objective_id": "obj01",
                "objective_text": "Convert numbers between common bases",
                "objective_order": 1,
                "curriculum_objective_id": "cur_obj01",
                "curriculum_objective_text": "Convert numbers between common bases",
                "kc_type": "concept",
                "kc_focus": "convert numbers between common bases",
            }
        ],
        "steps": [
            {
                "step_id": "step-intro",
                "step_kind": "intro",
                "instructional_type": None,
                "kc_type": None,
                "lesson_objective_id": None,
                "title": "Introduction",
                "content": "Review prior knowledge.",
                "estimated_minutes": 5,
                "activities": [],
                "blocks": [],
            },
            {
                "step_id": "step-core-01",
                "step_kind": "core",
                "instructional_type": "explain_only",
                "kc_type": "concept",
                "lesson_objective_id": "obj01",
                "title": "Place value",
                "content": "Explain place value.",
                "estimated_minutes": 20,
                "activities": [
                    {"who": "teacher", "what": "Model base conversion."},
                    {"who": "student", "what": "Answer guided questions."},
                ],
                "blocks": [
                    {
                        "id": "block-exp-01",
                        "type": "explanation",
                        "content": "Explain place value.",
                    }
                ],
            },
            {
                "step_id": "step-evaluation",
                "step_kind": "evaluation",
                "instructional_type": "check",
                "kc_type": None,
                "lesson_objective_id": None,
                "title": "Evaluation",
                "content": "Check understanding.",
                "estimated_minutes": 10,
                "activities": [],
                "blocks": [
                    {
                        "id": "block-eval-01",
                        "type": "practice",
                        "question": "Convert 1010 base 2 to base 10.",
                        "answer": "10",
                        "lesson_objective_id": "obj01",
                    }
                ],
            },
        ],
    }

    async def fake_build(*_):
        return _session_context()

    async def fake_persist(*args, **kwargs):
        return PlanVersionInfo(
            plan_id="LP-SS1-GMATH-T1-W01-S01",
            version_id="LPV-123",
            status="draft",
        )

    monkeypatch.setattr(plans_application_service, "build_session_context", fake_build)
    monkeypatch.setattr(plans_application_service, "persist_plan_version", fake_persist)

    dummy_generator = DummyGenerator(valid_session_plan)

    app.dependency_overrides[get_db] = _fake_db
    app.dependency_overrides[get_lesson_generation_service] = lambda: dummy_generator
    app.dependency_overrides[get_content_specifications] = SeededSpecifications
    app.dependency_overrides[get_session_plan_validator] = lambda: DummySchemaValidator()

    response = client.post(
        "/artefacts/lesson-plans/generate",
        json={
            "session_id": "SS1-GMATH-T1-W01-S01",
            "evidence_selection_strategy": "global_rlm",
        },
    )

    assert response.status_code == 200
    body = response.json()
    assert body["plan_id"] == "LP-SS1-GMATH-T1-W01-S01"
    assert body["version_id"] == "LPV-123"
    assert body["version_status"] == "draft"
    assert "session_plan" in body
    assert dummy_generator.last_kwargs is not None
    assert dummy_generator.last_kwargs["evidence_selection_strategy"] == "global_rlm"

    app.dependency_overrides.clear()


def test_generate_plan_session_missing(monkeypatch):
    _override_actor_as_manager(monkeypatch)

    async def fake_build(*_):
        return None

    monkeypatch.setattr(plans_application_service, "build_session_context", fake_build)

    app.dependency_overrides[get_db] = _fake_db
    app.dependency_overrides[get_lesson_generation_service] = lambda: DummyGenerator({})
    app.dependency_overrides[get_content_specifications] = SeededSpecifications
    app.dependency_overrides[get_session_plan_validator] = lambda: DummySchemaValidator()

    response = client.post("/artefacts/lesson-plans/generate", json={"session_id": "missing"})
    assert response.status_code == 404

    app.dependency_overrides.clear()


def test_generate_plan_invalid_session_plan(monkeypatch):
    _override_actor_as_manager(monkeypatch)
    invalid_session_plan = {"plan_id": "LP-1"}

    async def fake_build(*_):
        return _session_context()

    async def fake_persist(*_):
        return PlanVersionInfo(
            plan_id="LP-SS1-GMATH-T1-W01-S01",
            version_id="LPV-123",
            status="draft",
        )

    monkeypatch.setattr(plans_application_service, "build_session_context", fake_build)
    monkeypatch.setattr(plans_application_service, "persist_plan_version", fake_persist)

    app.dependency_overrides[get_db] = _fake_db
    app.dependency_overrides[get_lesson_generation_service] = lambda: DummyGenerator(
        invalid_session_plan,
    )
    app.dependency_overrides[get_content_specifications] = SeededSpecifications
    app.dependency_overrides[get_session_plan_validator] = lambda: DummySchemaValidator(
        schema_errors=[{"path": ["plan_id"], "message": "missing"}]
    )

    response = client.post(
        "/artefacts/lesson-plans/generate",
        json={"session_id": "SS1-GMATH-T1-W01-S01"},
    )
    assert response.status_code == 422

    app.dependency_overrides.clear()


def test_generating_a_plan_needs_a_signed_in_author() -> None:
    """Each generation spends on the model, so an anonymous caller is refused."""
    app.dependency_overrides.clear()
    response = client.post("/artefacts/lesson-plans/generate", json={"session_id": "any"})

    assert response.status_code in (401, 403)
