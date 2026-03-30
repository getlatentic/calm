from datetime import datetime
from types import SimpleNamespace

from fastapi.testclient import TestClient

from app.db.deps import get_db
from app.main import app

client = TestClient(app)


class FakeScalars:
    def __init__(self, result):
        self._result = result

    def first(self):
        return self._result


class FakeResult:
    def __init__(self, result):
        self._result = result

    def scalars(self):
        return FakeScalars(self._result)

    def first(self):
        return self._result


class FakeSession:
    def __init__(self, plan_result=None, pack_result=None):
        self._plan_result = plan_result
        self._pack_result = pack_result

    async def execute(self, stmt):
        stmt_str = str(stmt)
        if "study_packs" in stmt_str:
            return FakeResult(self._pack_result)
        # plan_versions + lesson_plans join query returns a tuple row
        return FakeResult(self._plan_result)


def test_get_plan_includes_compiled_pack_id():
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
        session_plan={},
        created_at=datetime.utcnow(),
    )

    mock_pack = SimpleNamespace(
        pack_id=pack_id,
        plan_version_id=version_id,
        created_at=datetime.utcnow(),
    )

    async def _fake_db():
        yield FakeSession(
            plan_result=(mock_version, mock_plan),
            pack_result=mock_pack,
        )

    app.dependency_overrides[get_db] = _fake_db

    response = client.get(f"/plans/{plan_id}")

    app.dependency_overrides.clear()

    assert response.status_code == 200
    data = response.json()
    assert data["plan_id"] == plan_id
    assert data["version_id"] == version_id
    assert data["compiled_pack_id"] == pack_id


def test_get_plan_no_pack_returns_null():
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
        session_plan={},
        created_at=datetime.utcnow(),
    )

    async def _fake_db():
        yield FakeSession(
            plan_result=(mock_version, mock_plan),
            pack_result=None,
        )

    app.dependency_overrides[get_db] = _fake_db

    response = client.get(f"/plans/{plan_id}")

    app.dependency_overrides.clear()

    assert response.status_code == 200
    data = response.json()
    assert data["compiled_pack_id"] is None


def test_get_plan_normalizes_saved_session_plan_content():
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
        session_plan={
            "steps": [
                {
                    "step_id": "step-core-01",
                    "step_kind": "core",
                    "instructional_type": "explain_practice",
                    "kc_type": "representation",
                    "lesson_objective_id": "obj01",
                    "title": "Practice",
                    "content": r"Write \(1,000,000,000,000\)\nIn words.",
                    "estimated_minutes": 10,
                    "mode": "Practice",
                    "teacher_activities": [],
                    "student_activities": [],
                    "blocks": [
                        {
                            "id": "block-pr-01",
                            "type": "practice",
                            "question": r"Write \(1,000,000,000,000\) in words.",
                            "answer": r"Digits: \(1,000,000,000,000\)\nWords: one trillion",
                            "hints": [r"Start with \(1,000,000,000,000\)."],
                        }
                    ],
                }
            ]
        },
        created_at=datetime.utcnow(),
    )

    async def _fake_db():
        yield FakeSession(
            plan_result=(mock_version, mock_plan),
            pack_result=None,
        )

    app.dependency_overrides[get_db] = _fake_db

    response = client.get(f"/plans/{plan_id}")

    app.dependency_overrides.clear()

    assert response.status_code == 200
    data = response.json()
    step = data["session_plan"]["steps"][0]
    block = step["blocks"][0]
    assert step["content"] == "Write $1,000,000,000,000$\nIn words."
    assert block["answer"] == "Digits: $1,000,000,000,000$\nWords: one trillion"
