from datetime import datetime
from types import SimpleNamespace
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.db.deps import get_db
from app.domains.compiler.models.compiler import TutoringPack
from app.domains.plans.models.plans import LessonPlan, PlanVersion
from app.main import app

client = TestClient(app)

# Helper to mock DB query chain
class FakeQuery:
    def __init__(self, result=None):
        self._result = result

    def filter(self, *args, **kwargs):
        return self

    def order_by(self, *args, **kwargs):
        return self

    def first(self):
        return self._result

    def join(self, *args, **kwargs):
        return self

class FakeSession:
    def __init__(self, plan_result=None, pack_result=None):
        self._plan_result = plan_result
        self._pack_result = pack_result

    def query(self, *models):
        if len(models) == 1 and models[0] == TutoringPack:
            return FakeQuery(self._pack_result)
        # Assumes query(PlanVersion, LessonPlan)...
        return FakeQuery(self._plan_result)

def test_get_plan_includes_compiled_pack_id():
    # Setup Data
    plan_id = "LP-TEST-1"
    version_id = "LPV-TEST-1"
    pack_id = "PACK-TEST-1"

    mock_plan = SimpleNamespace(
        id="uuid-plan",
        plan_id=plan_id,
        session_id="SESSION-1",
        subject="Math",
        track="General",
        grade="SS1",
    )

    mock_version = SimpleNamespace(
        id="uuid-version",
        version_id=version_id,
        plan_id=plan_id,
        status="approved",
        lesson_plan_text="# Plan",
        plan_ir_json={},
        created_at=datetime.utcnow(),
    )

    mock_pack = SimpleNamespace(
        pack_id=pack_id,
        plan_version_id=version_id,
        created_at=datetime.utcnow(),
    )

    # Mock DB
    def _fake_db():
        yield FakeSession(
            plan_result=(mock_version, mock_plan),
            pack_result=mock_pack,
        )

    app.dependency_overrides[get_db] = _fake_db

    # Test
    response = client.get(f"/plans/{plan_id}")

    # clean up
    app.dependency_overrides.clear()

    assert response.status_code == 200
    data = response.json()
    assert data["plan_id"] == plan_id
    assert data["version_id"] == version_id
    assert data["compiled_pack_id"] == pack_id

def test_get_plan_no_pack_returns_null():
    # Setup Data (Same as above but no pack)
    plan_id = "LP-TEST-1"
    version_id = "LPV-TEST-1"

    mock_plan = SimpleNamespace(
        id="uuid-plan",
        plan_id=plan_id,
        session_id="SESSION-1",
        subject="Math",
        track="General",
        grade="SS1",
    )

    mock_version = SimpleNamespace(
        id="uuid-version",
        version_id=version_id,
        plan_id=plan_id,
        status="approved",
        lesson_plan_text="# Plan",
        plan_ir_json={},
        created_at=datetime.utcnow(),
    )

    # Mock DB
    def _fake_db():
        yield FakeSession(
            plan_result=(mock_version, mock_plan),
            pack_result=None, # No pack
        )

    app.dependency_overrides[get_db] = _fake_db

    # Test
    response = client.get(f"/plans/{plan_id}")

    # clean up
    app.dependency_overrides.clear()

    assert response.status_code == 200
    data = response.json()
    assert data["compiled_pack_id"] is None
